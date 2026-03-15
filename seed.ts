/**
 * Seed script — populates the database with test data by calling the running API.
 * Usage: npx ts-node seed.ts
 * Requires the server to be running on http://localhost:3000
 */

const BASE = 'http://localhost:3000/api';

async function post(path: string, body: object, token?: string) {
  const res = await fetch(`${BASE}${path}`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: JSON.stringify(body),
  });
  const data = await res.json() as Record<string, unknown>;
  if (res.status >= 400) console.warn(`  ⚠  POST ${path} → ${res.status}:`, data['message'] ?? data);
  return data;
}

async function get(path: string, token: string) {
  const res = await fetch(`${BASE}${path}`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  return res.json() as Promise<Record<string, unknown>>;
}

// ─── 1. Users ────────────────────────────────────────────────────────────────

const USERS = [
  { username: 'alice',   email: 'alice@example.com',   password: 'Alice1234!' },
  { username: 'bob',     email: 'bob@example.com',     password: 'Bob1234!'   },
  { username: 'carol',   email: 'carol@example.com',   password: 'Carol1234!' },
  { username: 'dave',    email: 'dave@example.com',    password: 'Dave1234!'  },
  { username: 'eve',     email: 'eve@example.com',     password: 'Eve1234!'   },
];

// ─── 2. Books ─────────────────────────────────────────────────────────────────

const BOOKS = [
  { google_books_id: 'gb_gatsby',    title: 'The Great Gatsby',          authors: 'F. Scott Fitzgerald', published_date: '1925-04-10' },
  { google_books_id: 'gb_mockbird',  title: 'To Kill a Mockingbird',     authors: 'Harper Lee',           published_date: '1960-07-11' },
  { google_books_id: 'gb_1984',      title: '1984',                      authors: 'George Orwell',        published_date: '1949-06-08' },
  { google_books_id: 'gb_pride',     title: 'Pride and Prejudice',       authors: 'Jane Austen',          published_date: '1813-01-28' },
  { google_books_id: 'gb_hobbit',    title: 'The Hobbit',                authors: 'J.R.R. Tolkien',       published_date: '1937-09-21' },
  { google_books_id: 'gb_dune',      title: 'Dune',                      authors: 'Frank Herbert',        published_date: '1965-08-01' },
];

// ─── 3. Reviews ───────────────────────────────────────────────────────────────

const REVIEW_TEXTS: Record<string, string[]> = {
  gb_gatsby:   ['A haunting portrait of the American Dream.',          'Beautifully written but I found Gatsby hard to sympathise with.'],
  gb_mockbird: ['A timeless classic on justice and compassion.',       'Scout\'s perspective makes a heavy topic incredibly accessible.'],
  gb_1984:     ['Terrifyingly relevant even today.',                   'Dense but rewarding — the world-building is unmatched.'],
  gb_pride:    ['Witty, romantic, and still fresh after 200 years.',   'Austen\'s irony never gets old.'],
  gb_hobbit:   ['The perfect gateway into Middle-earth.',              'Light-hearted adventure that holds up on every reread.'],
  gb_dune:     ['Epic scope, deep politics — unlike anything else.',   'Slow start but absolutely worth it.'],
};

// ─── 4. Comments ──────────────────────────────────────────────────────────────

const COMMENT_POOL = [
  'Great review, totally agree!',
  'Interesting take — I had the opposite reaction.',
  'You nailed it. One of my favourites too.',
  'I need to reread this after your review.',
  'Couldn\'t agree more about the pacing.',
  'Have you read the sequel? Curious what you\'d think.',
];

// ─── Main ─────────────────────────────────────────────────────────────────────

async function main() {
  console.log('\n=== ChapterLink Seed Script ===\n');

  // Register users
  console.log('► Registering users...');
  for (const u of USERS) {
    await post('/authenticate/register', u);
    console.log(`  + ${u.username}`);
  }

  // Login all users and collect tokens + ids
  console.log('\n► Logging in...');
  const sessions: { username: string; email: string; token: string; id: number }[] = [];
  for (const u of USERS) {
    const res = await post('/authenticate/login', { email: u.email, password: u.password }) as { token?: string };
    if (!res.token) { console.error(`  ✗ Login failed for ${u.username}`); continue; }

    // Decode id from JWT payload (base64)
    const payload = JSON.parse(Buffer.from(res.token.split('.')[1], 'base64').toString()) as { id: number };
    sessions.push({ username: u.username, email: u.email, token: res.token, id: payload.id });
    console.log(`  ✓ ${u.username} (id: ${payload.id})`);
  }

  const [alice, bob, carol, dave, eve] = sessions;

  // Create books (alice's token)
  console.log('\n► Creating books...');
  const bookIds: Record<string, number> = {};
  for (const b of BOOKS) {
    const res = await post('/books', b, alice.token) as { book?: { book_id: number } };
    if (res.book) {
      bookIds[b.google_books_id] = res.book.book_id;
      console.log(`  + "${b.title}" (id: ${res.book.book_id})`);
    }
  }

  // Add books to user libraries with statuses
  // Status ids: 1=Want to Read, 2=Read, 3=Currently Reading
  console.log('\n► Adding books to libraries...');
  const libraryEntries = [
    { user: alice, google_books_id: 'gb_gatsby',   status_id: 2 },
    { user: alice, google_books_id: 'gb_mockbird', status_id: 2 },
    { user: alice, google_books_id: 'gb_1984',     status_id: 3 },
    { user: alice, google_books_id: 'gb_pride',    status_id: 1 },
    { user: bob,   google_books_id: 'gb_gatsby',   status_id: 2 },
    { user: bob,   google_books_id: 'gb_hobbit',   status_id: 2 },
    { user: bob,   google_books_id: 'gb_dune',     status_id: 3 },
    { user: carol, google_books_id: 'gb_1984',     status_id: 2 },
    { user: carol, google_books_id: 'gb_pride',    status_id: 2 },
    { user: carol, google_books_id: 'gb_dune',     status_id: 1 },
    { user: dave,  google_books_id: 'gb_hobbit',   status_id: 2 },
    { user: dave,  google_books_id: 'gb_mockbird', status_id: 2 },
    { user: dave,  google_books_id: 'gb_gatsby',   status_id: 1 },
    { user: eve,   google_books_id: 'gb_dune',     status_id: 2 },
    { user: eve,   google_books_id: 'gb_1984',     status_id: 2 },
    { user: eve,   google_books_id: 'gb_hobbit',   status_id: 3 },
  ];
  for (const entry of libraryEntries) {
    const book = BOOKS.find(b => b.google_books_id === entry.google_books_id)!;
    await post('/user_book', {
      user_id: entry.user.id,
      google_books_id: entry.google_books_id,
      title: book.title,
      authors: book.authors,
      status_id: entry.status_id,
    }, entry.user.token);
    console.log(`  + ${entry.user.username} → "${book.title}" (status ${entry.status_id})`);
  }

  // Write reviews (only for books with status=2/Read)
  console.log('\n► Writing reviews...');
  const reviewIds: number[] = [];
  const readEntries = libraryEntries.filter(e => e.status_id === 2);
  let reviewIdx = 0;
  for (const entry of readEntries) {
    const texts = REVIEW_TEXTS[entry.google_books_id];
    const review_text = texts[reviewIdx % texts.length];
    reviewIdx++;
    const rating = 3 + (reviewIdx % 3); // ratings 3, 4, or 5
    const res = await post('/reviews', {
      user_id: entry.user.id,
      google_books_id: entry.google_books_id,
      rating,
      review_text,
    }, entry.user.token) as { review?: { critic_id: number } };
    if (res.review) {
      reviewIds.push(res.review.critic_id);
      console.log(`  + ${entry.user.username} reviewed "${BOOKS.find(b => b.google_books_id === entry.google_books_id)!.title}" (★${rating})`);
    }
  }

  // Likes — each user likes a few reviews
  console.log('\n► Adding likes...');
  const likeEntries = [
    { user: bob,   critic_id: reviewIds[0] },
    { user: carol, critic_id: reviewIds[0] },
    { user: alice, critic_id: reviewIds[1] },
    { user: dave,  critic_id: reviewIds[1] },
    { user: eve,   critic_id: reviewIds[2] },
    { user: alice, critic_id: reviewIds[3] },
    { user: bob,   critic_id: reviewIds[4] },
    { user: carol, critic_id: reviewIds[5] },
  ].filter(e => e.critic_id !== undefined);
  for (const e of likeEntries) {
    await post('/likes', { critic_id: e.critic_id, user_id: e.user.id }, e.user.token);
    console.log(`  + ${e.user.username} liked review #${e.critic_id}`);
  }

  // Comments
  console.log('\n► Adding comments...');
  const commentEntries = [
    { user: bob,   critic_id: reviewIds[0], text: COMMENT_POOL[0] },
    { user: carol, critic_id: reviewIds[0], text: COMMENT_POOL[1] },
    { user: alice, critic_id: reviewIds[1], text: COMMENT_POOL[2] },
    { user: eve,   critic_id: reviewIds[2], text: COMMENT_POOL[3] },
    { user: dave,  critic_id: reviewIds[3], text: COMMENT_POOL[4] },
    { user: alice, critic_id: reviewIds[4], text: COMMENT_POOL[5] },
  ].filter(e => e.critic_id !== undefined);
  for (const e of commentEntries) {
    await post('/comments', { critic_id: e.critic_id, user_id: e.user.id, comment_text: e.text }, e.user.token);
    console.log(`  + ${e.user.username} commented on review #${e.critic_id}`);
  }

  // Follows
  console.log('\n► Creating follows...');
  const followEntries = [
    { follower: alice, followed: bob   },
    { follower: alice, followed: carol },
    { follower: bob,   followed: alice },
    { follower: bob,   followed: dave  },
    { follower: carol, followed: alice },
    { follower: carol, followed: eve   },
    { follower: dave,  followed: bob   },
    { follower: eve,   followed: alice },
    { follower: eve,   followed: carol },
  ];
  for (const e of followEntries) {
    await post('/followings', { follower_id: e.follower.id, followed_id: e.followed.id }, e.follower.token);
    console.log(`  + ${e.follower.username} → follows ${e.followed.username}`);
  }

  // Lists
  console.log('\n► Creating lists...');
  const listDefs = [
    { user: alice, title: 'All-time favourites',    description: 'Books I will always recommend.' },
    { user: bob,   title: 'Sci-fi essentials',       description: 'The sci-fi shelf everyone should own.' },
    { user: carol, title: 'Classic literature',      description: 'Timeless reads from the canon.' },
    { user: dave,  title: 'Weekend reads',           description: 'Shorter books perfect for a weekend.' },
  ];
  const listIds: number[] = [];
  for (const l of listDefs) {
    const res = await post('/lists', { user_id: l.user.id, title: l.title, description: l.description }, l.user.token) as { list?: { list_id: number } };
    if (res.list) {
      listIds.push(res.list.list_id);
      console.log(`  + "${l.title}" by ${l.user.username} (id: ${res.list.list_id})`);
    }
  }

  // Add books to lists
  console.log('\n► Populating lists...');
  const listBookEntries = [
    { listIdx: 0, google_books_id: 'gb_gatsby'   },
    { listIdx: 0, google_books_id: 'gb_mockbird' },
    { listIdx: 0, google_books_id: 'gb_1984'     },
    { listIdx: 1, google_books_id: 'gb_1984'     },
    { listIdx: 1, google_books_id: 'gb_dune'     },
    { listIdx: 2, google_books_id: 'gb_pride'    },
    { listIdx: 2, google_books_id: 'gb_mockbird' },
    { listIdx: 2, google_books_id: 'gb_gatsby'   },
    { listIdx: 3, google_books_id: 'gb_hobbit'   },
    { listIdx: 3, google_books_id: 'gb_pride'    },
  ];
  const users = [alice, bob, carol, dave];
  for (const e of listBookEntries) {
    const list_id = listIds[e.listIdx];
    const book = BOOKS.find(b => b.google_books_id === e.google_books_id)!;
    if (!list_id) continue;
    await post('/lists_book', {
      list_id,
      book_id: bookIds[e.google_books_id],
    }, users[e.listIdx].token);
    console.log(`  + "${book.title}" → list #${list_id}`);
  }

  console.log('\n✅ Seed complete!\n');
  console.log('Users created:');
  for (const u of USERS) console.log(`  ${u.username.padEnd(8)} ${u.email.padEnd(25)} pw: ${u.password}`);
}

main().catch(console.error);
