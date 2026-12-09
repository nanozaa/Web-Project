# Savoria Database ERD

```mermaid
erDiagram
  ROLE ||--o{ USER : assigns
  USER ||--o{ REFRESH-TOKEN : owns
  USER ||--o{ ADDRESS : owns
  USER ||--o{ ORDER : places
  USER ||--o{ RESERVATION : makes
  USER ||--o{ REVIEW : writes
  USER ||--o{ NOTIFICATION : receives
  ADDRESS o|--o{ ORDER : delivers
  MENU-CATEGORY ||--o{ MENU-ITEM : contains
  MENU-ITEM ||--o{ ORDER-ITEM : appears-in
  MENU-ITEM ||--o{ REVIEW : receives
  ORDER ||--o{ ORDER-ITEM : contains
  ORDER ||--o| PAYMENT : has
  REFRESH-TOKEN {
    string id PK
    string tokenHash UK
    string userId FK
    datetime expiresAt
    boolean revoked
  }
  DAILY-SALES-REPORT {
    string id PK
    datetime reportDate UK
    int totalOrders
    decimal totalRevenue
    json popularDishes
  }

  ROLE { string id PK string name UK }
  USER { string id PK string email UK string passwordHash string roleId FK }
  ADDRESS { string id PK string userId FK string line1 }
  MENU-CATEGORY { string id PK string name UK string slug UK }
  MENU-ITEM { string id PK string categoryId FK string name decimal price }
  ORDER { string id PK string orderNumber UK string userId FK enum status decimal total }
  ORDER-ITEM { string id PK string orderId FK string itemId FK int quantity }
  PAYMENT { string id PK string orderId UK enum method enum status decimal amount }
  RESERVATION { string id PK string userId FK datetime date string time int guests }
  REVIEW { string id PK string userId FK string itemId FK int rating }
  NOTIFICATION { string id PK string userId FK string title boolean read }
```
