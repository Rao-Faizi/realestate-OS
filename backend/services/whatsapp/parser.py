"""Meta Cloud API webhook payload parsing (FTLD 2.3.2).

Extracts structured inbound messages from the nested
entry → changes → value → messages envelope. Delivery receipts
(value.statuses) and unknown envelopes yield no messages and are
ignored gracefully.
"""

from dataclasses import dataclass
from datetime import datetime, timezone
from typing import Any


@dataclass(frozen=True)
class InboundMessage:
    wa_message_id: str
    phone_number: str        # sender's WhatsApp id (E.164 digits, no '+')
    profile_name: str        # sender's WhatsApp display name
    message_type: str        # "text", "audio", "image", "location", ...
    text_body: str | None    # populated only for text messages
    timestamp: datetime      # message time (UTC)
    phone_number_id: str     # the business phone number that received it

    @property
    def is_text(self) -> bool:
        return self.message_type == "text" and self.text_body is not None


def _parse_timestamp(raw: Any) -> datetime:
    try:
        return datetime.fromtimestamp(int(raw), tz=timezone.utc)
    except (TypeError, ValueError):
        return datetime.now(timezone.utc)


def parse_webhook_payload(payload: dict[str, Any]) -> list[InboundMessage]:
    """Flatten a Meta webhook envelope into inbound messages."""
    messages: list[InboundMessage] = []

    for entry in payload.get("entry", []):
        for change in entry.get("changes", []):
            if change.get("field") != "messages":
                continue
            value = change.get("value", {})
            phone_number_id = value.get("metadata", {}).get("phone_number_id", "")

            # Map wa_id -> profile name from the contacts array.
            names: dict[str, str] = {}
            for contact in value.get("contacts", []):
                wa_id = contact.get("wa_id", "")
                name = contact.get("profile", {}).get("name", "")
                if wa_id:
                    names[wa_id] = name

            for message in value.get("messages", []):
                sender = message.get("from", "")
                message_type = message.get("type", "unknown")
                text_body = None
                if message_type == "text":
                    text_body = message.get("text", {}).get("body")

                messages.append(
                    InboundMessage(
                        wa_message_id=message.get("id", ""),
                        phone_number=sender,
                        profile_name=names.get(sender, ""),
                        message_type=message_type,
                        text_body=text_body,
                        timestamp=_parse_timestamp(message.get("timestamp")),
                        phone_number_id=phone_number_id,
                    )
                )

    return messages
