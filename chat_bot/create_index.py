import os
import sys
import time

from dotenv import load_dotenv
from pinecone import Pinecone, ServerlessSpec

load_dotenv(override=True)

api_key = os.getenv("PINECONE_API_KEY")
index_name = "doclens-raw-vectors"
dimension = int(os.getenv("GEMINI_EMBEDDING_DIMENSION", "3072"))
cloud = os.getenv("PINECONE_CLOUD", "aws")
region = os.getenv("PINECONE_REGION", "us-east-1")

if not api_key:
    sys.exit("PINECONE_API_KEY is missing. Set it in chat_bot/.env first.")
if dimension != 3072:
    sys.exit(f"This index is configured for 3072 dimensions, but GEMINI_EMBEDDING_DIMENSION is {dimension}.")

pinecone = Pinecone(api_key=api_key)
listed_indexes = pinecone.list_indexes()
index_names = listed_indexes.names() if hasattr(listed_indexes, "names") else [item.name for item in listed_indexes]

if index_name not in index_names:
    pinecone.create_index(
        name=index_name,
        dimension=dimension,
        metric="cosine",
        spec=ServerlessSpec(cloud=cloud, region=region),
    )
else:
    description = pinecone.describe_index(index_name)
    if getattr(description, "dimension", None) != dimension:
        sys.exit(
            f"Index '{index_name}' already exists but is not a standard {dimension}-dimension vector index. "
            "Choose another unused index name and update PINECONE_INDEX."
        )

deadline = time.monotonic() + 300
while True:
    description = pinecone.describe_index(index_name)
    status = getattr(description, "status", None)
    ready = status.get("ready", False) if isinstance(status, dict) else getattr(status, "ready", False)
    if ready:
        break
    if time.monotonic() >= deadline:
        sys.exit(f"Timed out waiting for Pinecone index '{index_name}' to become ready.")
    time.sleep(2)

print(f"Pinecone index ready: {index_name}")
print(f"Index configuration: {description}")
print(f"Index host: {getattr(description, 'host', 'unknown')}")
