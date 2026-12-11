export const SAMPLE_JSON = `{
  "id": 1024,
  "name": "Nguyễn Văn An",
  "email": "an@example.com",
  "active": true,
  "score": 8.75,
  "nickname": null,
  "address": {
    "street": "12 Lê Lợi",
    "city": "Đà Nẵng",
    "geo": { "lat": 16.0544, "lng": 108.2022 }
  },
  "tags": ["admin", "editor"],
  "orders": [
    { "orderId": "A-001", "total": 250000, "paid": true, "note": null },
    { "orderId": "A-002", "total": 99000.5, "paid": false, "coupon": "TET2026" }
  ]
}`

export const SAMPLE_XML = `<?xml version="1.0" encoding="UTF-8"?>
<library name="Thư viện trung tâm" open="true">
  <address>
    <city>Hà Nội</city>
    <zip>100000</zip>
  </address>
  <book id="1" available="true">
    <title>Dế Mèn phiêu lưu ký</title>
    <author>Tô Hoài</author>
    <year>1941</year>
    <price>58000.5</price>
  </book>
  <book id="2" available="false">
    <title>Số đỏ</title>
    <author>Vũ Trọng Phụng</author>
    <year>1936</year>
  </book>
</library>`

export const SAMPLE_SCSS = `@use "sass:math";

$primary: #1b5fa8;
$gap: 16px;

@mixin card($radius: 10px) {
  border-radius: $radius;
  padding: math.div($gap, 2) $gap;
}

.panel {
  @include card;
  color: $primary;

  .title {
    font-weight: 700;

    &:hover {
      color: darken($primary, 10%);
    }
  }

  @media (max-width: 600px) {
    padding: 8px;
  }
}
`

export const SAMPLE_SASS = `$primary: #1b5fa8
$gap: 16px

=card($radius: 10px)
  border-radius: $radius
  padding: $gap

.panel
  +card
  color: $primary

  .title
    font-weight: 700

    &:hover
      color: lighten($primary, 10%)
`

export const SAMPLE_LESS = `@primary: #1b5fa8;
@gap: 16px;

.card(@radius: 10px) {
  border-radius: @radius;
  padding: (@gap / 2) @gap;
}

.panel {
  .card();
  color: @primary;

  .title {
    font-weight: 700;

    &:hover {
      color: darken(@primary, 10%);
    }
  }

  @media (max-width: 600px) {
    padding: 8px;
  }
}
`

export const SAMPLE_CSS = `.panel {
  border-radius: 10px;
  padding: 8px 16px;
  color: #1b5fa8;
}

.panel .title {
  font-weight: 700;
}

.panel .title:hover {
  color: #144780;
}

@media (max-width: 600px) {
  .panel {
    padding: 8px;
  }
}
`
