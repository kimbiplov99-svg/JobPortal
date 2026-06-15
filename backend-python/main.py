import os
import math
from datetime import datetime
from typing import List, Optional
from pathlib import Path
from fastapi import FastAPI, HTTPException, Query
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from pymongo import MongoClient
from dotenv import load_dotenv

# Load .env from parent directory
load_dotenv(dotenv_path=Path(__file__).resolve().parent.parent / ".env")

app = FastAPI(title="Job Semantic Search Service")

# CORS middleware config
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# MongoDB Connection
MONGODB_URI = os.getenv("MONGODB_URI", "mongodb://localhost:27017/job_board")
client = MongoClient(MONGODB_URI)

# Extract database name from URI, fallback to 'job_board'
try:
    _db_name = MONGODB_URI.split("/")[-1].split("?")[0] or "job_board"
except Exception:
    _db_name = "job_board"
db = client[_db_name]

descriptions_col = db["job_descriptions"]
embeddings_col = db["job_embeddings"]

# Embedding Engine with Fallback
class SemanticEmbeddingEngine:
    def __init__(self):
        self.model = None
        self.fallback_active = False
        
        # Predefined keywords for fallback semantic concept modeling
        self.concepts = [
            "software", "developer", "engineer", "fresher", "junior", "senior", 
            "intern", "remote", "cloud", "aws", "azure", "gcp", "frontend", 
            "backend", "fullstack", "data", "python", "java", "node", "javascript", 
            "react", "spring", "sql", "mongodb", "entry", "internship", "hybrid"
        ]
        # Synonyms for fallback expansion
        self.synonyms = {
            "fresher": ["entry", "junior", "no experience", "graduate", "beginner"],
            "junior": ["fresher", "entry", "beginner"],
            "remote": ["wfh", "work from home", "anywhere"],
            "developer": ["programmer", "engineer", "coder"],
            "engineer": ["developer", "programmer", "coder"],
            "cloud": ["aws", "azure", "gcp", "devops"],
            "senior": ["lead", "principal", "manager"]
        }
        
        try:
            print("Python: Attempting to load SentenceTransformer model 'all-MiniLM-L6-v2'...")
            from sentence_transformers import SentenceTransformer
            self.model = SentenceTransformer("all-MiniLM-L6-v2")
            print("Python: SentenceTransformer model loaded successfully.")
        except Exception as e:
            print(f"Python: Failed to load sentence-transformers ({e}). Activating Concept Fallback vectorizer.")
            self.fallback_active = True

    def get_embedding(self, text: str) -> List[float]:
        if not self.fallback_active and self.model is not None:
            try:
                embedding = self.model.encode(text)
                return [float(x) for x in embedding]
            except Exception as e:
                print(f"Python: Encoding failed, switching to fallback ({e})")
                self.fallback_active = True
        
        # Fallback Vectorizer: Generates a 384-dimensional vector based on vocabulary concept overlap
        vector = [0.0] * 384
        text_lower = text.lower()
        
        for idx, concept in enumerate(self.concepts):
            score = 0.0
            # Direct match
            if concept in text_lower:
                score += 1.0
            
            # Synonym matches
            if concept in self.synonyms:
                for syn in self.synonyms[concept]:
                    if syn in text_lower:
                        score += 0.5
            
            if idx < 384:
                vector[idx] = score
                
        # Normalize the vector to unit length
        sq_sum = sum(x*x for x in vector)
        if sq_sum > 0:
            norm = math.sqrt(sq_sum)
            vector = [x / norm for x in vector]
            
        return vector

embedding_engine = SemanticEmbeddingEngine()

# Pydantic Schemas
class JobDescriptionPayload(BaseModel):
    job_id: int
    description: str
    skills_required: List[str]
    interests_tags: List[str]

# Endpoints
@app.get("/")
def read_root():
    return {
        "message": "Python AI/Vector Search Service is running!",
        "fallback_active": embedding_engine.fallback_active
    }

@app.post("/api/python/jobs")
def save_job_description(payload: JobDescriptionPayload):
    try:
        # 1. Save job description to MongoDB
        descriptions_col.update_one(
            {"job_id": payload.job_id},
            {"$set": {
                "description": payload.description,
                "skills_required": payload.skills_required,
                "interests_tags": payload.interests_tags,
                "updated_at": datetime.utcnow()
            }},
            upsert=True
        )
        
        # 2. Compute embedding from description and skills
        combined_text = f"{payload.description} {' '.join(payload.skills_required)} {' '.join(payload.interests_tags)}"
        vector = embedding_engine.get_embedding(combined_text)
        
        # 3. Save embedding to MongoDB
        embeddings_col.update_one(
            {"job_id": payload.job_id},
            {"$set": {
                "embedding": vector,
                "updated_at": datetime.utcnow()
            }},
            upsert=True
        )
        
        return {"status": "success", "message": f"Job {payload.job_id} description and embedding saved."}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@app.get("/api/python/jobs/search")
def search_jobs(q: str = Query(..., description="Query string for semantic search")):
    try:
        # 1. Get embedding of query
        query_vector = embedding_engine.get_embedding(q)
        
        # 2. Fetch all embeddings from MongoDB
        all_embeddings = list(embeddings_col.find({}, {"job_id": 1, "embedding": 1}))
        if not all_embeddings:
            return []
            
        # 3. Calculate cosine similarity
        results = []
        for doc in all_embeddings:
            job_id = doc["job_id"]
            job_vector = doc["embedding"]
            
            # Compute dot product (since vector is normalized, dot product = cosine similarity)
            dot_product = sum(a * b for a, b in zip(query_vector, job_vector))
            
            results.append({
                "job_id": job_id,
                "similarity": dot_product
            })
            
        # Sort by similarity descending
        results.sort(key=lambda x: x["similarity"], reverse=True)
        
        # Keep top 15 matches
        top_results = results[:15]
        
        # 4. Fetch rich details for top results
        hydrated_results = []
        for item in top_results:
            desc_doc = descriptions_col.find_one({"job_id": item["job_id"]}, {"_id": 0})
            if desc_doc:
                hydrated_results.append({
                    "job_id": item["job_id"],
                    "similarity": round(item["similarity"], 4),
                    "description": desc_doc.get("description", ""),
                    "skills_required": desc_doc.get("skills_required", []),
                    "interests_tags": desc_doc.get("interests_tags", [])
                })
                
        return hydrated_results
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@app.get("/api/python/jobs/{job_id}")
def get_job_description(job_id: int):
    desc_doc = descriptions_col.find_one({"job_id": job_id}, {"_id": 0})
    if not desc_doc:
        raise HTTPException(status_code=404, detail="Job description not found in MongoDB")
    return desc_doc
