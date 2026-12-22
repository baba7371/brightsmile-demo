# Monthly Website & Lead Report Template

## {Clinic Name} — {Month Year}

| Metric | This Month | Last Month | Notes |
|---|---:|---:|---|
| Total Enquiries (Sheet rows) | `{COUNT}` | `{PREV}` | From `Leads` tab |
| Booked Appointments | `{BOOKED}` | `{PREV}` | Status = `Booked` |
| Call Button Taps *(if analytics on)* | `{CALLS}` | `{PREV}` | `click_call` |
| WhatsApp Button Taps *(if analytics on)* | `{WA}` | `{PREV}` | `click_whatsapp` |
| Directions Taps *(if analytics on)* | `{DIR}` | `{PREV}` | `click_directions` |

**Top Enquiry Sources:** `{utm_source breakdown}`
**Most Requested Services:** `{service breakdown}`
**Language Split:** `{en-IN vs hi-IN}`
**One Action for Next Month:** `{e.g., respond faster to evening enquiries}`

---

## Google Sheet Formulas (Works Even Without Analytics!)

Create a second tab named **`Summary`** pointing to `Leads` (where: `A` = Timestamp, `G` = Service, `I` = UTM Source, `M` = Language, `N` = Status):

```excel
=COUNTA(Leads!B2:B)
```
Total all-time leads.

```excel
=COUNTIFS(Leads!N2:N, "Booked")
```
Total booked appointments.

```excel
=QUERY(Leads!A2:N, "SELECT I, COUNT(B) WHERE B IS NOT NULL GROUP BY I ORDER BY COUNT(B) DESC LABEL I 'Source', COUNT(B) 'Leads'", 0)
```
Leads grouped by **`utm_source`**.

```excel
=QUERY(Leads!A2:N, "SELECT G, COUNT(B) WHERE B IS NOT NULL GROUP BY G ORDER BY COUNT(B) DESC LABEL G 'Service', COUNT(B) 'Leads'", 0)
```
Leads grouped by **Service**.

```excel
=QUERY(Leads!A2:N, "SELECT M, COUNT(B) WHERE B IS NOT NULL GROUP BY M LABEL M 'Language', COUNT(B) 'Leads'", 0)
```
Leads grouped by **Language (`en-IN` / `hi-IN`)**.

```excel
=COUNTIFS(Leads!A2:A, ">=01/12/2026", Leads!A2:A, "<=31/12/2026")
```
*(Or extract Month cleanly with a helper column `=TEXT(DATEVALUE(LEFT(A2,10)), "YYYY-MM")` and run `=QUERY` grouped by that helper column.)*
