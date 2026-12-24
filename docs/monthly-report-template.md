# Monthly Website & Appointment Request Report Template

## {Clinic Name} — {Month Year}

| Metric | This Month | Last Month | Notes |
|---|---:|---:|---|
| Total Appointment Requests (Sheet rows) | `{COUNT}` | `{PREV}` | From `Appointment Requests` tab |
| Confirmed / Booked Visits | `{BOOKED}` | `{PREV}` | Status = `Booked` |
| Call Button Taps *(if analytics on)* | `{CALLS}` | `{PREV}` | `click_call` |
| WhatsApp Button Taps *(if analytics on)* | `{WA}` | `{PREV}` | `click_whatsapp` |
| Directions Taps *(if analytics on)* | `{DIR}` | `{PREV}` | `click_directions` |

**Top Request Sources:** `{utm_source breakdown}`
**Most Requested Visit Types:** `{visit type breakdown}`
**Language Split:** `{en-IN vs hi-IN}`
**One Operational Action for Next Month:** `{e.g., confirm evening slots faster}`

---

## Google Sheet Formulas (Works Even Without Analytics)

Create a second tab named **`Summary`** pointing to **`Appointment Requests`** (where `A` = Timestamp, `E` = Visit Type / Service, `H` = Language, `I` = UTM Source, `M` = Status):

```excel
=COUNTA('Appointment Requests'!B2:B)
```
Total all-time appointment requests.

```excel
=COUNTIFS('Appointment Requests'!M2:M, "Booked")
```
Total booked visits.

```excel
=QUERY('Appointment Requests'!A2:M, "SELECT I, COUNT(B) WHERE B IS NOT NULL GROUP BY I ORDER BY COUNT(B) DESC LABEL I 'Source', COUNT(B) 'Appointment Requests'", 0)
```
Appointment requests grouped by **`utm_source`**.

```excel
=QUERY('Appointment Requests'!A2:M, "SELECT E, COUNT(B) WHERE B IS NOT NULL GROUP BY E ORDER BY COUNT(B) DESC LABEL E 'Visit Type', COUNT(B) 'Appointment Requests'", 0)
```
Appointment requests grouped by **Visit Type / Service**.

```excel
=QUERY('Appointment Requests'!A2:M, "SELECT H, COUNT(B) WHERE B IS NOT NULL GROUP BY H LABEL H 'Language', COUNT(B) 'Appointment Requests'", 0)
```
Appointment requests grouped by **Language (`en-IN` / `hi-IN`)**.
