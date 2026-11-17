from app.services.tts_service import (
    parse_unidirectional_audio,
    speaker_for_gender,
    to_http_tts_speaker,
    TTSServiceError,
)
import base64

import pytest


def test_maps_jupiter_speakers_to_http_uranus() -> None:
    assert to_http_tts_speaker("zh_female_vv_jupiter_bigtts") == "zh_female_vv_uranus_bigtts"
    assert to_http_tts_speaker("zh_male_yunzhou_jupiter_bigtts") == "zh_male_m191_uranus_bigtts"
    assert to_http_tts_speaker("zh_male_xiaotian_jupiter_bigtts") == "zh_male_taocheng_uranus_bigtts"


def test_gender_picks_opposite_timbre() -> None:
    assert speaker_for_gender("male") == "zh_female_vv_jupiter_bigtts"
    assert speaker_for_gender("女") == "zh_male_yunzhou_jupiter_bigtts"
    assert speaker_for_gender(None) == "zh_female_vv_jupiter_bigtts"


def test_parse_unidirectional_audio_joins_base64_chunks() -> None:
    first = base64.b64encode(b"abc").decode()
    second = base64.b64encode(b"def").decode()
    raw = (
        f'{{"code":0,"data":{{"audio_data":"{first}"}}}}\n'
        f'{{"code":20000000,"message":"ok","data":{{"audio_data":"{second}"}}}}\n'
    ).encode()
    assert parse_unidirectional_audio(raw) == b"abcdef"


def test_parse_unidirectional_audio_rejects_empty_json() -> None:
    with pytest.raises(TTSServiceError) as exc:
        parse_unidirectional_audio(b'{"code":55000000,"message":"resource mismatch"}\n')
    assert exc.value.status_code == 502
