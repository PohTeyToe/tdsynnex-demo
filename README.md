# Five Days

An independent work sample by Abdallah Safi for TD SYNNEX. Not affiliated with TD SYNNEX. Rough version.

A box arrives with units missing. Two published TD SYNNEX documents give a customer five days to report it, counted from different dates. Drag the customer further away and watch the two windows separate. Then see an assistant quote each document correctly, get opposite answers, and hand the case to a person.

## Run

```
npm run dev     # http://127.0.0.1:5200, needs Python 3
npm test        # date arithmetic, needs Node 22+
```

No build step and no dependencies.

## What is real

Read from the live pages on December 23, 2026.

- [Terms of sale](https://www.tdsynnex.com/ca/en/terms-and-conditions.html) (US and Canada): the invoice date window, the "acceptance in full" sentence and the order of precedence.
- [Canadian claim guide](https://www.tdsynnex.com/na/ca/td-synnex-customer-care/freight-damage-short-guidelines/): the delivery date window.
- [Request template](https://www.tdsynnex.com/na/ca/td-synnex-customer-care/wp-content/uploads/sites/146/2025/07/Customer-Batch-Request-Create-Template.xlsx): the two codes, and the label and packing slip a shortage claim asks for.
- [Warehouse address](https://www.tdsynnex.com/na/ca/sales-warehouses/): 6901 Creditview Road, Mississauga.
- [FY2025 10-K](https://www.sec.gov/Archives/edgar/data/1177394/000162828026003598/snx-20251130.htm): "We generally invoice a customer upon shipment, or in accordance with specific contractual provisions."

## What is sample

The customer, order, price and trip lengths. The assistant's answers are scripted; the dates in them are computed. No model runs.

## Assumptions

Days are calendar days, because neither page defines them. The sample invoice is dated the day the box ships. The page doesn't say which document governs a given claim.

Archivo is used under the SIL Open Font License (`fonts/LICENSE`).
