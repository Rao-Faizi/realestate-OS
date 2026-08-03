"""Parser tests — FTLD 2.3.2 (extraction of phone, name, body)."""

from datetime import timezone

from services.whatsapp.parser import parse_webhook_payload


def make_text_payload(
    *,
    sender: str = "15551234567",
    name: str = "Jane Buyer",
    body: str = "I want to buy a 3-bed house",
    phone_number_id: str = "phone-id-1",
) -> dict:
    return {
        "object": "whatsapp_business_account",
        "entry": [
            {
                "id": "waba-id",
                "changes": [
                    {
                        "field": "messages",
                        "value": {
                            "messaging_product": "whatsapp",
                            "metadata": {
                                "display_phone_number": "15550001111",
                                "phone_number_id": phone_number_id,
                            },
                            "contacts": [
                                {"profile": {"name": name}, "wa_id": sender}
                            ],
                            "messages": [
                                {
                                    "from": sender,
                                    "id": "wamid.ABC123",
                                    "timestamp": "1751536800",
                                    "type": "text",
                                    "text": {"body": body},
                                }
                            ],
                        },
                    }
                ],
            }
        ],
    }


def test_parses_text_message_fields():
    messages = parse_webhook_payload(make_text_payload())
    assert len(messages) == 1
    msg = messages[0]
    assert msg.phone_number == "15551234567"
    assert msg.profile_name == "Jane Buyer"
    assert msg.text_body == "I want to buy a 3-bed house"
    assert msg.wa_message_id == "wamid.ABC123"
    assert msg.phone_number_id == "phone-id-1"
    assert msg.is_text
    assert msg.timestamp.tzinfo == timezone.utc


def test_non_text_message_detected():
    payload = make_text_payload()
    message = payload["entry"][0]["changes"][0]["value"]["messages"][0]
    message["type"] = "audio"
    del message["text"]

    messages = parse_webhook_payload(payload)
    assert len(messages) == 1
    assert messages[0].message_type == "audio"
    assert messages[0].text_body is None
    assert not messages[0].is_text


def test_status_only_payload_yields_no_messages():
    payload = {
        "object": "whatsapp_business_account",
        "entry": [
            {
                "changes": [
                    {
                        "field": "messages",
                        "value": {
                            "metadata": {"phone_number_id": "phone-id-1"},
                            "statuses": [{"id": "wamid.X", "status": "delivered"}],
                        },
                    }
                ]
            }
        ],
    }
    assert parse_webhook_payload(payload) == []


def test_unrelated_field_ignored():
    payload = {
        "entry": [{"changes": [{"field": "account_update", "value": {}}]}]
    }
    assert parse_webhook_payload(payload) == []


def test_empty_payload():
    assert parse_webhook_payload({}) == []
