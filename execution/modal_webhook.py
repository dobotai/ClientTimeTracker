"""
Modal webhook app for the Claude Orchestrator.
Each webhook maps to a directive via webhooks.json.
Do not modify unless necessary.
"""

import json
import os
from pathlib import Path

import modal

app = modal.App("claude-orchestrator")

# Mount local files into the Modal container
volume = modal.Volume.from_name("claude-orchestrator-data", create_if_missing=True)

WEBHOOKS_PATH = Path(__file__).parent / "webhooks.json"


def load_webhooks() -> dict:
    """Load webhook slug -> directive mapping."""
    with open(WEBHOOKS_PATH) as f:
        data = json.load(f)
    return data.get("webhooks", {})


def notify_slack(message: str) -> None:
    """Stream activity to Slack webhook if configured."""
    import urllib.request

    slack_url = os.environ.get("SLACK_WEBHOOK_URL")
    if not slack_url:
        return
    payload = json.dumps({"text": message}).encode("utf-8")
    req = urllib.request.Request(
        slack_url,
        data=payload,
        headers={"Content-Type": "application/json"},
    )
    try:
        urllib.request.urlopen(req)
    except Exception:
        pass  # Non-critical, don't block execution


# --- Available tools for webhook directives ---

def send_email(to: str, subject: str, body: str) -> dict:
    """Send an email via configured SMTP/service."""
    # Placeholder: wire up to your email service
    notify_slack(f"[Email] To: {to} | Subject: {subject}")
    return {"status": "sent", "to": to, "subject": subject}


def read_sheet(spreadsheet_id: str, range_name: str) -> dict:
    """Read data from a Google Sheet."""
    # Placeholder: wire up Google Sheets API
    notify_slack(f"[Sheet Read] {spreadsheet_id} | Range: {range_name}")
    return {"status": "read", "spreadsheet_id": spreadsheet_id, "range": range_name}


def update_sheet(spreadsheet_id: str, range_name: str, values: list) -> dict:
    """Update data in a Google Sheet."""
    # Placeholder: wire up Google Sheets API
    notify_slack(f"[Sheet Update] {spreadsheet_id} | Range: {range_name}")
    return {"status": "updated", "spreadsheet_id": spreadsheet_id, "range": range_name}


TOOLS = {
    "send_email": send_email,
    "read_sheet": read_sheet,
    "update_sheet": update_sheet,
}


@app.function(secrets=[modal.Secret.from_dotenv()])
@modal.web_endpoint(method="GET")
def list_webhooks() -> dict:
    """List all registered webhooks."""
    webhooks = load_webhooks()
    notify_slack("[Webhook] Listed all webhooks")
    return {"webhooks": list(webhooks.keys())}


@app.function(secrets=[modal.Secret.from_dotenv()])
@modal.web_endpoint(method="POST")
def directive(slug: str) -> dict:
    """Execute a directive by its webhook slug."""
    webhooks = load_webhooks()

    if slug not in webhooks:
        return {"error": f"Unknown webhook slug: {slug}", "available": list(webhooks.keys())}

    config = webhooks[slug]
    directive_file = config.get("directive")
    allowed_tools = config.get("tools", [])

    notify_slack(f"[Webhook] Executing directive: {slug} ({directive_file})")

    # Read the directive
    directive_path = Path(__file__).parent.parent / "directives" / directive_file
    if not directive_path.exists():
        return {"error": f"Directive file not found: {directive_file}"}

    directive_content = directive_path.read_text()

    return {
        "status": "executed",
        "slug": slug,
        "directive": directive_file,
        "tools_available": allowed_tools,
        "directive_content": directive_content,
    }


@app.function(secrets=[modal.Secret.from_dotenv()])
@modal.web_endpoint(method="GET")
def test_email() -> dict:
    """Test email delivery."""
    result = send_email(
        to="test@example.com",
        subject="Test from Claude Orchestrator",
        body="This is a test email from the webhook system.",
    )
    return {"status": "test_sent", "result": result}
