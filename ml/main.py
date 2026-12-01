"""Local hazard intelligence. Model suggestions are advisory, never verification."""
from functools import lru_cache
from threading import Lock
import os
import numpy as np
from fastapi import FastAPI
from pydantic import BaseModel, Field
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.linear_model import LogisticRegression
from sklearn.pipeline import make_pipeline
from sklearn.metrics.pairwise import cosine_similarity

app = FastAPI(title='CivicPulse Intelligence')
EXAMPLES = {
    'Waterlogging': ['street flooded after rain', 'standing water blocking vehicles', 'water accumulated on the road', 'drain overflow submerged lane'],
    'Road accident': ['two cars collided at junction', 'bike crash on highway', 'vehicle accident causing traffic', 'truck hit a car'],
    'Road damage': ['deep pothole in road', 'broken asphalt and uneven surface', 'large crater in pavement', 'road surface cracked and damaged'],
    'Road blockage': ['road closed by debris', 'barricade obstructing traffic', 'street blocked by construction material', 'route impassable due to obstruction'],
    'Fallen tree': ['tree fell across road', 'fallen branches blocking lane', 'uprooted tree after storm', 'large tree collapsed onto street'],
    'Fire': ['building on fire', 'smoke and flames from shop', 'vehicle burning on street', 'fire broke out in warehouse'],
    'Electrical hazard': ['live wire hanging overhead', 'sparking electric pole', 'exposed electrical cable on ground', 'power line fallen onto road'],
    'Infrastructure': ['bridge railing damaged', 'broken footpath slab', 'collapsed public wall', 'damaged streetlight structure'],
    'Other': ['unusual noise near park', 'lost object on pavement', 'unknown issue in public area', 'unclear observation near building'],
}
texts = [x for values in EXAMPLES.values() for x in values]
labels = [k for k, values in EXAMPLES.items() for _ in values]
classifier = make_pipeline(TfidfVectorizer(ngram_range=(1,2), sublinear_tf=True), LogisticRegression(max_iter=500, C=10))
classifier.fit(texts, labels)
lock = Lock()

@lru_cache(maxsize=1)
def encoder():
    from sentence_transformers import SentenceTransformer
    return SentenceTransformer('sentence-transformers/all-MiniLM-L6-v2', device='cpu')

class Candidate(BaseModel):
    id: str = Field(max_length=100)
    description: str = Field(max_length=500)

class Request(BaseModel):
    text: str = Field(min_length=1, max_length=500)
    candidates: list[Candidate] = Field(default_factory=list, max_length=50)

@app.get('/health')
def health():
    return {'status': 'ok', 'semantic_enabled': os.getenv('CIVICPULSE_SEMANTIC') == '1'}

@app.post('/analyze')
def analyze(request: Request):
    text = request.text.strip()
    if not text:
        return {'category': 'Other', 'method': 'tfidf-logistic', 'matches': []}
    probabilities = classifier.predict_proba([text])[0]
    index = int(np.argmax(probabilities))
    category = str(classifier.classes_[index]) if probabilities[index] >= .25 else 'Other'
    documents = [text] + [c.description for c in request.candidates]
    method = 'tfidf-logistic / character TF-IDF'
    scores = []
    if os.getenv('CIVICPULSE_SEMANTIC') == '1':
        with lock:
            vectors = encoder().encode(documents + texts, normalize_embeddings=True)
        scores = (vectors[1:len(documents)] @ vectors[0]).tolist()
        similarities = vectors[len(documents):] @ vectors[0]
        best = int(np.argmax(similarities))
        category = labels[best] if similarities[best] >= .35 else 'Other'
        method = 'MiniLM pretrained embeddings'
    elif request.candidates:
        # Fit a request-local vectorizer to avoid shared mutable inference state.
        matrix = TfidfVectorizer(analyzer='char_wb', ngram_range=(3,5), sublinear_tf=True).fit_transform(documents)
        scores = cosine_similarity(matrix[:1], matrix[1:])[0].tolist()
    matches = [{'id': c.id, 'score': round(float(s), 3)} for c, s in zip(request.candidates, scores)]
    matches.sort(key=lambda x: x['score'], reverse=True)
    return {'category': category, 'method': method, 'matches': matches}
