/* 08 · Off the clock: the words. Draft lines, natural and plain; swap in your own.
   art: which drawing the card gets (offclock.js line art, scenes.js scene). a: the card's accent. tag: the chip on the v2 card. */
export const OFF = { eyebrow: 'About // 05', title: 'Off the clock' };

export const HOBBIES = [
  { id: 'draw', art: 'pencil', a: '#ff7a59', title: 'Drawing', tag: 'Pencil, paint, markers',
    line: 'Mostly anime, sometimes a portrait or a poster. It’s how I slow down and actually look at things, and the same eye decides how my pages feel.' },
  { id: 'read', art: 'book', a: '#5b82ff', title: 'Reading', tag: 'Always one on the go',
    line: 'Murakami and Hosseini, all of Amish’s Shiva and Ram Chandra books, Frankl, Clear, Covey, Manson. Reading is how I borrow other people’s ways of thinking.' },
  { id: 'make', art: 'gears', a: '#2ec4a6', title: 'Making things', tag: 'Workshop hours',
    line: 'Engineering for the fun of it: taking things apart, putting them back better, building what didn’t need to exist.' },
  { id: 'talk', art: 'mic', a: '#b06cff', title: 'Public speaking', tag: 'Mic in hand',
    line: 'Standing up in front of a room and making an idea land. Still the quickest way to find out if I really understand it.' },
  { id: 'lead', art: 'flag', a: '#ffb020', title: 'Leading hackathon teams', tag: '36 hours, no sleep',
    line: 'Splitting the work, keeping it calm at 3am, shipping by the deadline. The Hack-O-Hire finals and GRiD semi-finals both came out of weekends like that.' },
];

/* the Drawing card shows these, one after another (files in art/, cropped from the photos) */
export const DRAWINGS = [
  { src: new URL('./art/hinata.jpg', import.meta.url).href, title: 'Hinata', from: 'Haikyuu!!' },
  { src: new URL('./art/gojo.jpg', import.meta.url).href, title: 'Satoru Gojo', from: 'Jujutsu Kaisen' },
  { src: new URL('./art/tanjiro.jpg', import.meta.url).href, title: 'Tanjiro', from: 'Demon Slayer' },
  { src: new URL('./art/portrait.jpg', import.meta.url).href, title: 'A portrait', from: 'Graphite' },
  { src: new URL('./art/killua.jpg', import.meta.url).href, title: 'Killua', from: 'Hunter x Hunter' },
  { src: new URL('./art/jiraiya.jpg', import.meta.url).href, title: 'Jiraiya', from: 'Naruto' },
  { src: new URL('./art/nanami.jpg', import.meta.url).href, title: 'Kento Nanami', from: 'Jujutsu Kaisen' },
  { src: new URL('./art/earth.jpg', import.meta.url).href, title: 'There is no Planet B', from: 'A poster' },
];

/* the Reading card's shelf: each book's real cover (books/, from the Open Library Covers API), then its title and author */
const cover = f => new URL(`./books/${f}.jpg`, import.meta.url).href;
export const BOOKS = [
  { cover: cover('atomic-habits'), title: 'Atomic Habits', by: 'James Clear' },
  { cover: cover('splendid-suns'), title: 'A Thousand Splendid Suns', by: 'Khaled Hosseini' },
  { cover: cover('kafka'), title: 'Kafka on the Shore', by: 'Haruki Murakami' },
  { cover: cover('seven-habits'), title: 'The 7 Habits of Highly Effective People', by: 'Stephen R. Covey' },
  { cover: cover('meaning'), title: 'Man’s Search for Meaning', by: 'Viktor E. Frankl' },
  { cover: cover('meluha'), title: 'The Immortals of Meluha', by: 'Amish Tripathi · Shiva Trilogy' },
  { cover: cover('nagas'), title: 'The Secret of the Nagas', by: 'Amish Tripathi · Shiva Trilogy' },
  { cover: cover('vayuputras'), title: 'The Oath of the Vayuputras', by: 'Amish Tripathi · Shiva Trilogy' },
  { cover: cover('ikshvaku'), title: 'Ram: Scion of Ikshvaku', by: 'Amish Tripathi · Ram Chandra series' },
  { cover: cover('sita'), title: 'Sita: Warrior of Mithila', by: 'Amish Tripathi · Ram Chandra series' },
  { cover: cover('raavan'), title: 'Raavan: Enemy of Aryavarta', by: 'Amish Tripathi · Ram Chandra series' },
  { cover: cover('lanka'), title: 'War of Lanka', by: 'Amish Tripathi · Ram Chandra series' },
  { cover: cover('subtle-art'), title: 'The Subtle Art of Not Giving a F*ck', by: 'Mark Manson' },
  { cover: cover('everything-fcked'), title: 'Everything Is F*cked', by: 'Mark Manson' },
];
