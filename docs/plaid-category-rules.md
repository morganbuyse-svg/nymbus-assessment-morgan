# How Plaid's categories map to the app

Decided by the owner. Reason: "the app is about choices, not every movement of money."

The mapping is coded in `scripts/plaid-sandbox-explore.mjs` (`classify`). Plaid's own list is in `docs/plaid-categories-not-in-app.md`.

## Not purchases: left out of the app and every total
- Income (all)
- Transfers in and out (all)
- Credit card payments. They would double count purchases already on the card.

## The app's categories

| App category | Plaid categories |
|---|---|
| Health (new) | Medical, Personal care |
| Travel (new) | Flights, Lodging, Rental cars, Other travel |
| Everything else (new) | General services, Government and non-profit (including donations), Bank fees, all Loan payments except credit cards. Not discretionary unless the person picks it |
| Shopping | General merchandise, Home improvement |
| Subscriptions | TV and movies, Music and audio. A guess, and people can change it |
| Going out | The rest of Entertainment |
| Rides | Taxis and ride shares, Bikes and scooters |
| Transit | Public transit, Gas, Parking, Tolls, Other transportation |
| Dining out, Coffee, Groceries, Housing, Utilities | Unchanged. Restaurants, fast food and other food and drink go to Dining out. Rent goes to Housing, other Rent and utilities go to Utilities |
| Needs a category | Plaid gives no category, or low confidence. The person is asked once. Reason: "better to check once than wrongly assume, particularly if it's a recurring charge." |

## Assumed by Kiro, not decided
- Beer, wine and liquor stores go to Going out.
- Plaid confidence "unknown" is treated like low.
- Low confidence is checked first, so a low-confidence transfer or income row would show as Needs a category.
