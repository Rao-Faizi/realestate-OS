"""Structured-output contracts for the AI engine (FTLD 3.3.2).

The extraction model is bound to the LLM via structured output so the
qualification data always arrives as validated JSON — never free text.
"""

from pydantic import BaseModel, Field


class LeadExtraction(BaseModel):
    """Everything the AI can learn about the lead from the conversation."""

    name: str | None = Field(
        default=None,
        description="The customer's full name, if stated anywhere in the conversation.",
    )
    email: str | None = Field(
        default=None,
        description="The customer's email address, if stated.",
    )
    city: str | None = Field(
        default=None,
        description="The city the customer lives in or wants property in, if stated.",
    )
    intent: str | None = Field(
        default=None,
        description='The customer\'s goal: exactly one of "Buy", "Sell", or "Invest", if determinable.',
    )
    budget: float | None = Field(
        default=None,
        description=(
            "The customer's numeric budget in the business's currency, if stated. "
            "Convert shorthand like '500k' to 500000."
        ),
    )
    wants_property_matches: bool = Field(
        default=False,
        description=(
            "True if the customer's newest message asks to see properties, "
            "listings, options, or 'what do you have' style requests."
        ),
    )
    wants_scheduling: bool = Field(
        default=False,
        description=(
            "True if the customer's newest message asks to schedule, book, or "
            "attend a viewing/visit/meeting/call (e.g. 'can I see it Saturday?', "
            "'let's book a visit')."
        ),
    )
    chosen_slot_number: int | None = Field(
        default=None,
        description=(
            "If the assistant previously offered a NUMBERED list of time slots "
            "and the newest message picks one (e.g. 'option 2', 'the second one', "
            "'2 works'), the 1-based number picked. Otherwise null."
        ),
    )
    offer_amount: float | None = Field(
        default=None,
        description=(
            "If the newest message states a numeric purchase offer or counter-offer "
            "for a property (e.g. 'I can do 720k', 'would you take 450000?'), "
            "the amount in the business currency. Convert shorthand ('720k' -> 720000)."
        ),
    )
    referenced_property_id: str | None = Field(
        default=None,
        description=(
            "If the customer references a specific listing by its Ref ID "
            "(shown as 'Ref: <id>' in prior messages) or clearly names one "
            "property from a recently offered list, that property_id. Otherwise null."
        ),
    )
    identity_changed: bool = Field(
        default=False,
        description=(
            "True ONLY if the latest message makes clear a DIFFERENT person is now "
            "writing from this same WhatsApp number (e.g. 'this is his wife', "
            "'I'm Sarah, John's colleague'). A person merely correcting their own "
            "details is NOT an identity change."
        ),
    )
    new_person_name: str | None = Field(
        default=None,
        description="If identity_changed is true, the new person's name if they gave one.",
    )
