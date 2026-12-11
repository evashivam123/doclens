import math

from google.genai import types

from app.core.errors import ApiError


def embed_texts(gemini_client, settings, texts: list[str], task_type: str) -> list[list[float]]:
    response = gemini_client.models.embed_content(
        model=settings.gemini_embedding_model,
        contents=texts,
        config=types.EmbedContentConfig(
            task_type=task_type,
            output_dimensionality=settings.gemini_embedding_dimension,
        ),
    )
    embeddings = response.embeddings or []
    if len(embeddings) != len(texts):
        raise ApiError(502, "Gemini returned an incomplete embedding response")

    normalized = []
    for item in embeddings:
        values = list(item.values or [])
        if len(values) != settings.gemini_embedding_dimension:
            raise ApiError(502, "Gemini returned an embedding with an unexpected dimension")
        norm = math.sqrt(sum(value * value for value in values))
        if not norm:
            raise ApiError(502, "Gemini returned an empty embedding")
        normalized.append([value / norm for value in values])
    return normalized
