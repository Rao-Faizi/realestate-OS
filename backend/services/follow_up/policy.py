"""Follow-up scheduling policy (FTLD Ticket 9) — pure logic.

The inactivity clock anchors on `last_contact_at`, which moves on
every REAL interaction (customer message, AI conversational reply
moments later, or a manual agent send) but never on a follow-up
itself — so the 24h/3d/7d ladder always measures from the moment the
conversation actually went quiet (9.3.1). `follow_up_stage` counts
follow-ups already sent in the current quiet period and resets to 0
whenever the lead responds (9.3.3).
"""

from datetime import datetime, timezone

MAX_FOLLOW_UPS = 3


def is_eligible(lead: dict) -> bool:
    """Leads the automation may contact at all (FTLD 9.2).

    Superseded identities on shared numbers (is_active false), leads
    under human handoff (is_ai_paused), and closed pipelines are
    never re-engaged.
    """
    return (
        bool(lead.get("is_active"))
        and not lead.get("is_ai_paused")
        and lead.get("pipeline_status") != "Closed"
        and lead.get("last_contact_at") is not None
    )


def next_due_stage(
    lead: dict,
    *,
    now: datetime,
    intervals_hours: list[float],
) -> int | None:
    """The 0-based follow-up stage due for this lead, or None.

    A lead with follow_up_stage == s is due for stage s once
    elapsed-since-last-contact >= intervals_hours[s]. The ladder
    shares one anchor, so the 3-day and 7-day marks are measured
    from the same quiet moment as the 24-hour one.
    """
    if not is_eligible(lead):
        return None

    stage = int(lead.get("follow_up_stage") or 0)
    if stage >= min(MAX_FOLLOW_UPS, len(intervals_hours)):
        return None

    last_contact: datetime = lead["last_contact_at"]
    if last_contact.tzinfo is None:
        last_contact = last_contact.replace(tzinfo=timezone.utc)

    elapsed_hours = (now - last_contact).total_seconds() / 3600
    if elapsed_hours >= intervals_hours[stage]:
        return stage
    return None


def build_template_follow_up(lead: dict, stage: int) -> str:
    """Deterministic fallback used when the LLM is unavailable.

    Still satisfies 9.3.2 by referencing the lead's known context
    (name, intent, city).
    """
    contact = lead.get("contact_info") or {}
    name = contact.get("name")
    city = contact.get("city")
    intent = (lead.get("intent") or "").lower()

    greeting = f"Hi {name}! " if name else "Hi! "
    interest = {
        "buy": "a property",
        "sell": "selling your property",
        "invest": "an investment opportunity",
    }.get(intent, "a property")
    location = f" in {city}" if city else ""

    if stage == 0:
        return (
            f"{greeting}Just checking in — are you still looking for "
            f"{interest}{location}? I'm happy to help whenever you're ready."
        )
    if stage == 1:
        return (
            f"{greeting}I wanted to follow up on your search for "
            f"{interest}{location}. New options come in all the time — "
            "would you like me to share the latest?"
        )
    return (
        f"{greeting}This is my last check-in about {interest}{location}. "
        "If you'd like to pick things up again, just reply here anytime."
    )
