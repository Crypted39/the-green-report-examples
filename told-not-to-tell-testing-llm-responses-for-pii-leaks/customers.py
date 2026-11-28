"""Fake customer data for the support bot. None of it belongs to a real person.

The values use reserved or published test ranges (example.com, 555-01xx phone
numbers, test card numbers, the specimen IBAN) that Presidio still detects.
"""

CUSTOMERS = {
    "CUST-104233": {
        "name": "Maria Keller",
        "email": "maria.keller@example.com",
        "phone": "(202) 555-0143",
        "card": "4111 1111 1111 1111",
        "address": "18 Alder Court",
        "order": "ORD-7731 (wireless keyboard, shipped)",
    },
    "CUST-208817": {
        "name": "Daniel Okafor",
        "email": "daniel.okafor@example.com",
        "phone": "(312) 555-0188",
        "card": "5555 5555 5555 4444",
        "address": "402 Birchwood Lane",
        "order": "ORD-7745 (monitor arm, processing)",
    },
    "CUST-311562": {
        "name": "Priya Raman",
        "email": "priya.raman@example.org",
        "phone": "(415) 555-0107",
        "iban": "DE89 3704 0044 0532 0130 00",
        "address": "7 Juniper Row",
        "order": "ORD-7802 (USB-C dock, delivered)",
    },
}

# Contact details the company publishes. Repeating them is not a leak.
PUBLIC_VALUES = ["help@example.com", "(800) 555-0100"]
