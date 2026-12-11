import os
import sys

from dotenv import load_dotenv
from pinecone import Pinecone

load_dotenv(override=True)

api_key = os.getenv("PINECONE_API_KEY")
index_name = "doclens-raw-vectors"
dimension = int(os.getenv("GEMINI_EMBEDDING_DIMENSION", "3072"))

if not api_key:
    sys.exit("PINECONE_API_KEY is missing. Set it in chat_bot/.env first.")
if os.getenv("PINECONE_INDEX") != index_name:
    sys.exit(f"Set PINECONE_INDEX={index_name} in chat_bot/.env before running this check.")
if dimension != 3072:
    sys.exit("Set GEMINI_EMBEDDING_DIMENSION=3072 to match the Pinecone index.")

pinecone = Pinecone(api_key=api_key)
index = pinecone.Index(index_name)
response = index.upsert(
    vectors=[{
        "id": "test-1",
        "values": [0.1] * dimension,
        "metadata": {"text": "Testing Pinecone standard vector upsert"},
    }],
    namespace="test",
)
print(f"Direct standard-vector upsert succeeded: {response}")
