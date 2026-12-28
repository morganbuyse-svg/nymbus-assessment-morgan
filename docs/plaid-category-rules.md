# How Plaid's categories map to the app

Decided by the owner. Reason: "the app is about choices, not every movement of money."

The mapping is coded in `server/plaid/classify.ts` (`classify` and `DETAILED_RULES`), with a copy in `scripts/plaid-sandbox-explore.mjs`. The three must say the same thing. Plaid's v2 categories use the same names as the ones here. Plaid's own list is in `docs/plaid-categories-not-in-app.md`.

## Not purchases: left out of the app and every total
- Income (all)
- Transfers in and out (all)
- Credit card payments. They would double count purchases already on the card.
- Loan disbursements (every `LOAN_DISBURSEMENTS_*` category). Money borrowed is not a purchase. Suggested, not decided by the owner.

## The app's categories

| App category | Plaid categories |
|---|---|
| Fast food | Fast food, Vending machines |
| Clothes | Clothing and accessories |
| Electronics | Electronics |
| Books | Bookstores and newsstands |
| Games | Video games |
| Fitness | Gyms and fitness centers, Sporting goods |
| Gas and parking | Gas, Parking, Tolls |
| Personal care | Every other Personal care category (hair and beauty, laundry and more) |
| Home goods | All Home improvement (furniture, hardware, repair and maintenance, security, other) |
| Pets | Pet supplies, Veterinary services |
| Gifts | Gifts and novelties, Donations |
| Health | Medical (except veterinary services) |
| Travel | Flights, Lodging, Rental cars, Other travel |
| Everything else | General services, Government and non-profit (except donations), Bank fees, all Loan payments except credit cards. Not discretionary unless the person picks it |
| Shopping | The rest of General merchandise (superstores, online marketplaces, department stores, discount stores, other) |
| Subscriptions | TV and movies, Music and audio. A guess, and people can change it |
| Going out | The rest of Entertainment |
| Rides | Taxis and ride shares, Bikes and scooters |
| Transit | Public transit, Other transportation |
| Dining out, Coffee, Groceries, Housing, Utilities | Unchanged. Restaurants and other food and drink go to Dining out. Rent goes to Housing, other Rent and utilities go to Utilities |
| Needs a category | Plaid gives no category, or low confidence. The person is asked once. Reason: "better to check once than wrongly assume, particularly if it's a recurring charge." |

## Assumed by Kiro, not decided
- Beer, wine and liquor stores go to Going out.
- Plaid confidence "unknown" is treated like low.
- Low confidence is checked first, so a low-confidence transfer or income row would show as Needs a category.

## Order the rules run in

1. No category, or low or unknown confidence: Needs a category.
2. Income, transfers, loan disbursements, credit card payments: left out.
3. The detailed-category table above (Fast food to Gifts).
4. Other `PERSONAL_CARE_*` to Personal care, other `HOME_IMPROVEMENT_*` to Home goods.
5. The group rules for everything else.
