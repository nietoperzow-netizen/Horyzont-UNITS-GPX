# Jak napisać nadajnik (symulator trackera) — notatka dla programisty

Ten dokument opisuje, jak zbudować własny **nadajnik pozycji** (symulator
trackera, aplikację telefonu, mostek z innego systemu), który wysyła pozycje
do serwera GPS Relay.

Serwer odbiera **wyłącznie zwykłe zapytanie HTTP GET** z parametrami w adresie.
Nie ma POST, nie ma JSON body, nie ma uwierzytelniania poza kodem trackera.

> Format jest wciąż propozycją roboczą (`PROTOCOL_TODO.md`, sekcja A).
> Zmiany mogą dotyczyć nazw parametrów i jednostek — nie samej zasady.

---

## 1. Adres i metoda

```text
GET https://horizongps.bieda.it/osmand?id=KOD&lat=52.2297&lon=21.0122&time=1765195200
```

| Element | Wartość |
|---|---|
| Metoda | **tylko GET** (POST → `405`) |
| Ścieżka | `/osmand` (inna → `404`) |
| Parametry | w query string (`?id=...&lat=...`) |
| Limit długości adresu | 2048 bajtów (→ `414`) |
| Odpowiedź | JSON, zawsze `content-type: application/json` |

Nie wysyłaj danych w body — get nie ma body, a serwer go nie czyta.

---

## 2. Parametry

| Parametr | Wymagany | Format / zakres | Uwagi |
|---|---|---|---|
| `id` | tak | litery, cyfry, `.` `_` `:` `-`, maks. 64 znaki | kod trackera — musi być zarejestrowany w Horyzoncie |
| `lat` | tak | −90 … 90 | szerokość |
| `lon` | tak | −180 … 180 | długość |
| `time` **albo** `timestamp` | tak | epoch: sekundy albo milisekundy | wykrywane po wartości: `< 1e11` = sekundy |
| `alt` | nie | metry, −500 … 10000 | wysokość (nie `altitude`) |
| `speed` | nie | 0 … 1000 | jednostka ustalona roboczo: **m/s** |
| `bearing` | nie | 0 … 360 | stopnie; 360 traktowane jak 0 |
| `batt` | nie | 0 … 100 | procenty (nie `battery`) |

Zasady:

- **Nazwy są dokładnie takie.** `altitude`, `battery`, `tracker`, `code` —
  zignorowane (nieznane parametry serwer pomija, nie zwraca błędu!).
- **Brak danych = pomiń parametr, nie wysyłaj zera.** Serwer ustawi `null`.
  `speed=0` to realny pomiar „stoi", a nie „nie wiem".
- **Przecinek dziesiętny działa** (`52,2297`), ale kropka jest bezpieczniejsza.
- **Czas musi być świeży:** nie starszy niż 24 h, nie więcej niż 5 min
  w przyszłość (tolerancja zegara).
- **`lat=0&lon=0` jest odrzucane** (400) — to typowy objaw braku sygnału.
- Wszystkie wartości są liczbami zapisanymi tekstem w adresie.

---

## 3. Kolejność — kod musi być najpierw zarejestrowany

Nadajnik nie wie o operacjach i nie wysyła `operation`, `group`, `user`,
`label`. Serwer przypisuje je po `id` na podstawie rejestru.

1. **Klient Horyzontu** łączy się przez WebSocket (`wss://horizongps.bieda.it`)
   i wysyła `register` z kodem trackera:
   ```json
   { "type": "register", "operation": "test-1",
     "trackers": [ { "code": "abc123", "label": "Symulator" } ] }
   ```
2. **Nadajnik** wysyła GET z `id=abc123` i pomiarem.
3. Serwer sprawdza `id`, znajduje operację i przekazuje pozycję przez
   WebSocket do klientów tej operacji.

Kod w `register` i w GET musi być **identyczny**. Przypisanie żyje tylko
w pamięci RAM — wygasa po 2 min bez heartbeatu i pakietów z trackera
oraz po restarcie serwera. Horyzont musi wtedy zarejestrować kod ponownie
(tym samym kodem).

Gdy kod nie jest zarejestrowany, serwer odpowiada
`200 {"status":"ignored","reason":"brak aktywnej operacji dla tego kodu"}`.
**To nie błąd** — nikt teraz nie obserwuje operacji.

---

## 4. Odpowiedzi serwera i reakcja nadajnika

| Odpowiedź | Kiedy | Co robi nadajnik |
|---|---|---|
| `200 {"status":"ok"}` | pozycja przyjęta i przekazana | nic — następny pomiar za interwał |
| `200 {"status":"ignored",...}` | kod nie należy do aktywnej operacji | nic — nie ponawiać w pętli |
| `400 {"status":"error","reason":"..."}` | zły kod, współrzędne, czas, 0,0 | **nie ponawiać** — popraw dane (błąd programisty) |
| `404` | zła ścieżka | poprawić adres |
| `405` | nie GET | wysłać GET |
| `414` | adres za długi | skrócić parametry |
| `429` + `Retry-After` | przekroczony limit pakietów | odczekać wskazane sekundy |
| `500` | błąd serwera | spróbować za chwilę |

Nigdy nie ponawiaj natychmiast po błędzie 4xx — to nic nie naprawi.
Na 429 odczekaj `Retry-After` (nagłówek podaje sekundy).

---

## 5. Częstotliwość

- Limit: **60 pakietów na minutę** na jeden kod trackera (`RATE_LIMIT_MAX`).
- Zalecany interwał: **10–30 sekund**.
- Każdy poprawny pakiet **podtrzymuje życie operacji** (odświeża TTL).
- Szybsze nadawanie nie zwiększa dokładności trasy — to po prostu więcej
  punktów w tej samej linii i więcej ruchu.

---

## 6. Minimalny przykład — Node.js (bez bibliotek)

```js
// Wysyla jedna pozycje co 15 s. KOD musi byc zarejestrowany w Horyzoncie.
const URL_BASE = 'https://horizongps.bieda.it/osmand';
const CODE = 'abc123';

async function sendPosition(lat, lon, extra = {}) {
  const params = new URLSearchParams({
    id: CODE,
    lat: String(lat),
    lon: String(lon),
    time: String(Math.floor(Date.now() / 1000)),
    ...extra,
  });
  const response = await fetch(`${URL_BASE}?${params}`);
  const body = await response.json();
  if (response.status >= 400) {
    console.error('blad wysylki', response.status, body);
  }
  return body; // { status: 'ok' } albo { status: 'ignored', ... }
}

setInterval(() => {
  sendPosition(52.2297, 21.0122, { alt: '110', speed: '12.5', bearing: '90', batt: '80' })
    .catch((error) => console.error('brak sieci', error.message));
}, 15000);
```

W przeglądarce `fetch` zadziała tak samo, ale inna domena może zablokować
żądanie (CORS) — serwer nie wysyła nagłówków CORS dla `/osmand`, więc
symulator uruchamiaj z Node albo z VPS, nie z przeglądarki.

---

## 7. Wariant z systemd / pętlą w bashu (test bez kodu)

```bash
while true; do
  curl -s "https://horizongps.bieda.it/osmand?id=abc123&lat=52.2297&lon=21.0122&time=$(date +%s)"
  sleep 15
done
```

Albo pojedynczy test z VPS:

```bash
curl "https://horizongps.bieda.it/osmand?id=abc123&lat=52.2297&lon=21.0122&time=$(date +%s)"
```

---

## 8. Typowe błędy nowego nadajnika

| Objaw | Przyczyna | Poprawka |
|---|---|---|
| `ignored` mimo poprawnych danych | kod nie zarejestrowany w Horyzoncie | wyślij `register` z tym kodem |
| `ignored` po chwili | operacja wygasła (brak heartbeatu 2 min) | Horyzont musi wysyłać heartbeat co ~25 s |
| `400` z „brak znacznika czasu" | zła nazwa pola (`timestamp` działa, `ts` nie) | użyj `time` albo `timestamp` |
| `400` z „znacznik czasu zbyt stary" | wysyłasz stałą datę albo czas w złych jednostkach | epoch z `Date.now()`; sekundy i milisekundy oba OK |
| `400` z „współrzędne 0,0" | brak fixu GPS / puste wartości | pomiń wysyłkę, gdy nie ma pozycji |
| `405` | wysyłasz POST | tylko GET |
| `404` | brak `/osmand` w adresie | `https://domena/osmand?...` |
| wysokość/bateria zawsze `null` | nazwy `altitude`/`battery` | użyj `alt`/`batt` |
| `429` | więcej niż 60/min | wydłuż interwał |
| `speed` interpretowana dziwnie | jednostka nieustalona | wysyłaj m/s (robocze ustalenie) |

---

## 9. Checklist nadajnika

- [ ] GET na `https://horizongps.bieda.it/osmand` (nie HTTPS na port 40257, nie inna ścieżka).
- [ ] Wysyłane `id`, `lat`, `lon`, `time` (albo `timestamp`).
- [ ] `id` identyczny z kodem w `register` klienta Horyzontu.
- [ ] Opcjonalne parametry mają nazwy `alt`, `speed`, `bearing`, `batt`; brak danych = pominięte.
- [ ] Czas z `Date.now()` (nie stała, nie lokalna strefa).
- [ ] Interwał 10–30 s; obsługa 429 z odczekaniem.
- [ ] Błędy 4xx logowane, ale bez natychmiastowego ponawiania.
- [ ] Kod nie jest publikowany w screenach ani zgłoszeniach.
- [ ] Świadomość: `200 ok` nie oznacza, że ktoś patrzy na mapę — `ignored` też jest OK.
- [ ] Świadomość: prędkość w m/s (jednostka do zatwierdzenia w `PROTOCOL_TODO.md`, A5).
