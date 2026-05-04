from app.utils.embedding import EmbeddingService


def test_extract_embedding_from_standard_payload() -> None:
    payload = {"data": [{"embedding": [0.1, 0.2, 0.3]}]}
    vector = EmbeddingService._extract_embedding(payload)
    assert vector == [0.1, 0.2, 0.3]


def test_extract_embedding_from_multimodal_payload() -> None:
    payload = {"data": {"embedding": [1, 2, 3]}}
    vector = EmbeddingService._extract_embedding(payload)
    assert vector == [1.0, 2.0, 3.0]


def test_build_request_for_multimodal_uri() -> None:
    service = EmbeddingService()
    service._embedding_uri = "/embeddings/multimodal"
    service._model = "doubao-embedding-vision-250615"

    body = service._build_request("hello")

    assert body["model"] == "doubao-embedding-vision-250615"
    assert body["encoding_format"] == "float"
    assert body["input"] == [{"type": "text", "text": "hello"}]


def test_build_request_for_standard_uri() -> None:
    service = EmbeddingService()
    service._embedding_uri = "/embeddings"
    service._model = "doubao-embedding-text-240715"

    body = service._build_request("hello")

    assert body["model"] == "doubao-embedding-text-240715"
    assert body["input"] == "hello"
    assert isinstance(body["dimensions"], int)
