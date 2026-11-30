# LifeLink - Database Schema (ER Diagram)

GitHub renders the diagram below automatically. To export an image, paste the code block into
[mermaid.live](https://mermaid.live) and download it as PNG/SVG.

```mermaid
erDiagram
    USER ||--o| DONOR : "has profile (role = donor)"
    USER ||--o{ REQUEST : "raises (role = hospital)"
    USER ||--o{ RESPONSE : "gives (role = donor)"
    REQUEST ||--o{ RESPONSE : "receives"

    USER {
        ObjectId _id PK
        string name
        string email UK
        string password "bcrypt hash, select false"
        string role "donor | hospital | admin"
        string phone "required for hospital"
        string city "required for hospital"
        boolean isActive
        string[] refreshTokens "SHA-256 hashes, select false"
        date createdAt
        date updatedAt
    }

    DONOR {
        ObjectId _id PK
        ObjectId user FK "unique -> USER"
        string bloodGroup "A+ A- B+ B- AB+ AB- O+ O-"
        string city "lowercase"
        date lastDonationDate "not in the future"
        boolean isAvailable
        date createdAt
        date updatedAt
    }

    REQUEST {
        ObjectId _id PK
        ObjectId hospital FK "-> USER"
        string patientName
        string bloodGroup
        number units "1 to 20, whole number"
        string urgency "normal | urgent | critical"
        string city "lowercase"
        date neededBy
        string notes
        string status "open | fulfilled | cancelled"
        number unitsFulfilled
        date createdAt
        date updatedAt
    }

    RESPONSE {
        ObjectId _id PK
        ObjectId request FK "-> REQUEST"
        ObjectId donor FK "-> USER"
        string status "accepted | declined | completed"
        string message
        date respondedAt
        date createdAt
        date updatedAt
    }
```

## Relationships

| Relationship | Type | How it is stored |
| --- | --- | --- |
| User -> Donor | one to one | `Donor.user` references `User._id` (unique) |
| User (hospital) -> Request | one to many | `Request.hospital` references `User._id` |
| Request -> Response | one to many | `Response.request` references `Request._id` |
| User (donor) -> Response | one to many | `Response.donor` references `User._id` |

## Indexes

| Collection | Index | Purpose |
| --- | --- | --- |
| User | `{ email: 1 }` unique | Login lookup, no duplicate accounts |
| User | `{ role: 1, isActive: 1 }` | Admin user filtering |
| Donor | `{ user: 1 }` unique | One profile per user |
| Donor | `{ bloodGroup: 1, city: 1, isAvailable: 1, lastDonationDate: 1 }` | **Donor matching query** and stock aggregation |
| Request | `{ status: 1, bloodGroup: 1, city: 1 }` | Donors browsing open requests, stats |
| Request | `{ hospital: 1, createdAt: -1 }` | A hospital's own request list |
| Response | `{ request: 1, donor: 1 }` unique | A donor responds once per request |
| Response | `{ donor: 1, updatedAt: -1 }` | Donor response history |

## Aggregation pipelines

| Endpoint | Collections | Stages |
| --- | --- | --- |
| `GET /api/stats/blood-groups` | Request | `$group` by blood group with `$sum` / `$cond` / `$subtract` |
| `GET /api/stats/blood-groups` | Donor | `$group` by blood group with `$cond`, `$ifNull`, `$lte` (eligibility) |
| `GET /api/stats/my-requests` | Request + Response | `$match` -> `$lookup` -> `$project` with `$filter` / `$size` -> `$sort` |
| `GET /api/stats/overview` | User, Request, Response | `$group` by role / status |
