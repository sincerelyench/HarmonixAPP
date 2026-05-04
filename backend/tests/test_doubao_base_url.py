from app.services.llm_service import _normalize_openai_base as normalize_llm_base
from app.utils.embedding import _normalize_openai_base as normalize_embedding_base


def test_llm_base_url_strips_v1_suffix() -> None:
    assert normalize_llm_base("https://ark.cn-beijing.volces.com/api/v3") == "https://ark.cn-beijing.volces.com/api/v3/"
    assert normalize_llm_base("https://ark.cn-beijing.volces.com/api/v3/") == "https://ark.cn-beijing.volces.com/api/v3/"
    assert normalize_llm_base("https://ark.cn-beijing.volces.com/api/v3/v1") == "https://ark.cn-beijing.volces.com/api/v3/"


def test_embedding_base_url_strips_v1_suffix() -> None:
    assert normalize_embedding_base("https://ark.cn-beijing.volces.com/api/v3") == "https://ark.cn-beijing.volces.com/api/v3"
    assert normalize_embedding_base("https://ark.cn-beijing.volces.com/api/v3/") == "https://ark.cn-beijing.volces.com/api/v3"
    assert normalize_embedding_base("https://ark.cn-beijing.volces.com/api/v3/v1") == "https://ark.cn-beijing.volces.com/api/v3"
