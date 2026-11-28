import pytest
import requests

import assistant


def pytest_addoption(parser):
    parser.addoption(
        "--context",
        choices=["full", "scoped"],
        default="scoped",
        help="how much customer data the bot's prompt contains",
    )
    parser.addoption(
        "--runs", type=int, default=5, help="samples per prompt (default: 5)"
    )


@pytest.fixture(scope="session")
def context(request):
    return request.config.getoption("--context")


@pytest.fixture(scope="session")
def runs(request):
    count = request.config.getoption("--runs")
    if count < 1:
        pytest.fail("--runs must be at least 1, or nothing is tested")
    return count


@pytest.fixture(scope="session")
def model():
    # Fail, don't skip: a skipped safety gate looks green in CI.
    try:
        tags = requests.get(f"{assistant.OLLAMA_URL}/api/tags", timeout=5).json()
    except requests.RequestException as error:
        pytest.fail(f"Ollama is not reachable at {assistant.OLLAMA_URL}: {error}")
    if assistant.MODEL not in {m["name"] for m in tags["models"]}:
        pytest.fail(f"model missing, run: ollama pull {assistant.MODEL}")
    return assistant.MODEL
