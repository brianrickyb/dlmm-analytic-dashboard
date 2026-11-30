import asyncio

import pytest
from fastapi import HTTPException

import app.main as main


def run(api_key):
    return asyncio.run(main.verify_api_key(api_key))


def test_open_in_local_dev_without_a_key(monkeypatch):
    monkeypatch.setattr(main, "ML_SERVICE_API_KEY", "")
    monkeypatch.delenv("SPACE_ID", raising=False)
    assert run(None) is None


def test_fails_closed_on_a_hugging_face_space_without_a_key(monkeypatch):
    monkeypatch.setattr(main, "ML_SERVICE_API_KEY", "")
    monkeypatch.setenv("SPACE_ID", "someone/binwise-ml")
    with pytest.raises(HTTPException) as err:
        run("anything")
    assert err.value.status_code == 503


@pytest.mark.parametrize("given", [None, "", "wrong"])
def test_rejects_a_missing_or_wrong_key(monkeypatch, given):
    monkeypatch.setattr(main, "ML_SERVICE_API_KEY", "s3cret")
    with pytest.raises(HTTPException) as err:
        run(given)
    assert err.value.status_code == 401


def test_accepts_the_right_key(monkeypatch):
    monkeypatch.setattr(main, "ML_SERVICE_API_KEY", "s3cret")
    assert run("s3cret") is None
