import json
import re
from anthropic import Anthropic
from sqlalchemy import select
from app.core.config import settings
from app.core.constants import CATEGORIES
from app.database import SessionLocal
from app.models import Ticket, Activity, Priority, Setting

PRIORITIES = [p.value for p in Priority]

SYSTEM_PROMPT = f"""You are a customer-support triage assistant.
Analyse the support ticket and reply with ONLY a JSON object, no other text:
{{"summary": "<1-2 sentence summary, in the same language as the ticket>",
  "category": "<one of: {', '.join(CATEGORIES)}>",
  "priority": "<one of: {', '.join(PRIORITIES)}>",
  "confidence": <number between 0 and 1>}}
Priority guide: urgent = money lost / service fully down / security issue;
high = payment or order blocked; medium = normal problem; low = question or minor issue."""

REPLY_PROMPT = """You are an assistant helping a customer-support agent.
Draft a polite, short reply to the customer and a resolution checklist for the agent.
Reply with ONLY a JSON object, no other text:
{"reply": "<reply to customer, same language as the ticket>",
 "steps": ["<step 1>", "<step 2>", "<step 3>"]}
Use at most 4 steps. Never invent facts such as refund amounts, dates or order numbers."""


def get_config(db):
    """Use the key saved in the database first, otherwise the one in .env."""
    rows = {s.key: s.value for s in db.scalars(select(Setting)).all()}
    key = rows.get("llm_api_key") or settings.LLM_API_KEY
    model = rows.get("llm_model") or settings.LLM_MODEL
    return key, model


def _fallback(title: str, description: str) -> dict:
    text = f"{title} {description}".lower()
    rules = [
        ("Billing", ["payment", "refund", "charged", "invoice", "पेमेंट", "पैसे"], "high"),
        ("Order & Delivery", ["order", "delivery", "shipping", "ऑर्डर"], "high"),
        ("Account & Login", ["login", "password", "account", "otp", "लॉगिन"], "medium"),
        ("Technical", ["error", "crash", "bug", "not working", "slow"], "medium"),
    ]
    for cat, words, prio in rules:
        if any(w in text for w in words):
            return {"summary": description[:150], "category": cat, "priority": prio, "confidence": 0.5}
    return {"summary": description[:150], "category": "Other", "priority": "medium", "confidence": 0.4}


def analyze_ticket(title, description, category, api_key, model, raise_errors=False) -> dict:
    if not api_key:
        return _fallback(title, description)
    try:
        client = Anthropic(api_key=api_key)
        msg = client.messages.create(
            model=model,
            max_tokens=400,
            system=SYSTEM_PROMPT,
            messages=[{"role": "user", "content":
                       f"Subject: {title}\nCategory chosen by customer: {category}\nDescription: {description}"}],
        )
        raw = msg.content[0].text
        data = json.loads(re.search(r"\{.*\}", raw, re.S).group())
        if data["category"] not in CATEGORIES or data["priority"] not in PRIORITIES:
            raise ValueError("Invalid AI output")
        data["confidence"] = max(0.0, min(1.0, float(data["confidence"])))
        return data
    except Exception as e:
        if raise_errors:
            raise
        print(f"[AI] failed, using fallback: {e}")
        return _fallback(title, description)


def run_ai_analysis(ticket_id: int) -> None:
    db = SessionLocal()
    try:
        ticket = db.get(Ticket, ticket_id)
        if not ticket:
            return
        key, model = get_config(db)
        result = analyze_ticket(ticket.title, ticket.description, ticket.category, key, model)
        ticket.ai_summary = result["summary"]
        ticket.ai_category = result["category"]
        ticket.ai_confidence = result["confidence"]
        ticket.priority = Priority(result["priority"])
        db.add(Activity(ticket_id=ticket.id, user_id=None,
                        action=f"AI analysis done: {result['category']} · {result['priority'].title()} priority"))
        db.commit()
    finally:
        db.close()


def _fallback_reply(title: str, description: str, category: str) -> dict:
    steps = {
        "Billing": ["Check the payment / transaction", "Look for a duplicate or failed charge",
                    "Start a refund if needed", "Confirm the outcome with the customer"],
        "Order & Delivery": ["Check the order status", "Verify that the payment was received",
                             "Confirm the order manually", "Inform the customer"],
        "Account & Login": ["Check the account", "Send a password reset link",
                            "Ask the customer to try logging in again"],
        "Technical": ["Ask where the error appears", "Request a screenshot and device details",
                      "Try to reproduce the issue", "Provide a fix or workaround"],
    }.get(category, ["Understand the problem", "Ask for any missing details", "Provide a solution"])
    reply = (
        "Hello, we have received your request and are looking into it. "
        "We will update you shortly. If you have any more details such as a screenshot, please share them. Thank you."
    )
    return {"reply": reply, "steps": steps}


def suggest_reply(title, description, category, public_comments, api_key, model) -> dict:
    """public_comments = [(name, message), ...] (internal notes are excluded)"""
    if not api_key:
        return {**_fallback_reply(title, description, category), "source": "template"}
    try:
        history = "\n".join(f"{who}: {msg}" for who, msg in public_comments[-10:]) or "(no messages yet)"
        client = Anthropic(api_key=api_key)
        msg = client.messages.create(
            model=model,
            max_tokens=600,
            system=REPLY_PROMPT,
            messages=[{"role": "user", "content":
                       f"Subject: {title}\nCategory: {category}\nDescription: {description}\n\nConversation so far:\n{history}"}],
        )
        raw = msg.content[0].text
        data = json.loads(re.search(r"\{.*\}", raw, re.S).group())
        steps = [str(s) for s in data["steps"]][:4]
        return {"reply": str(data["reply"]), "steps": steps, "source": "ai"}
    except Exception as e:
        print(f"[AI] suggest_reply failed, using template: {e}")
        return {**_fallback_reply(title, description, category), "source": "template"}