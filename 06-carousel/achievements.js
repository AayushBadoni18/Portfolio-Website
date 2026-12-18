/* ═════════════════════════════════════════════════════════════
   06 · What each card says when you open it. Facts are from the resume only;
   `story` is short on purpose.
   Keyed by the card ids in cards-art.js.
   ═════════════════════════════════════════════════════════════ */
export const ACH = {
  eyebrow: 'Achievements // 03',
  title: 'Achievements',
  hint: 'Drag or scroll to spin · click a card',
  hintTouch: 'Swipe to spin · tap a card',
  words: ['Achieved', 'Built', 'Won', 'Shipped', 'Earned'],   // the word in the middle of the ring, changing as it turns
};

export const STORY = {
  icpc: { title: 'ICPC Regionalist', sub: 'International Collegiate Programming Contest, 2026',
    chips: [['Contest', 'ICPC'], ['Round', 'Regionals'], ['Year', '2026']],
    story: 'Qualified for the 2026 ICPC regionals: teams of three sharing one computer, five hours, ranked by problems solved and time.' },
  hackerrank: { title: 'Gold in Problem Solving', sub: 'HackerRank, 6 stars',
    chips: [['Badge', 'Gold'], ['Stars', '6★'], ['Track', 'Problem Solving']],
    story: 'The highest tier of HackerRank’s Problem Solving badge, earned on algorithm and data-structure challenges.' },
  codeforces: { title: 'Codeforces Specialist', sub: 'Peak rating 1427',
    chips: [['Rank', 'Specialist'], ['Peak', '1427']],
    story: 'Specialist on Codeforces, with a peak rating of 1427 from rated contests against programmers worldwide.' },
  problems: { title: '1,000+ problems solved', sub: 'And counting',
    chips: [['Solved', '1,000+'], ['Focus', 'Algorithms · DS']],
    story: 'More than a thousand problems solved across competitive-programming platforms. Practice that never really stops.' },
  cgpa: { title: '9.28 CGPA', sub: 'B.E. Information Technology, Army Institute of Technology',
    chips: [['CGPA', '9.28 / 10'], ['Degree', 'B.E. IT']],
    story: 'A 9.28 CGPA in Information Technology at the Army Institute of Technology, Pune.' },
  codechef: { title: '3★ on CodeChef', sub: 'Rated coder',
    chips: [['Rating', '3★'], ['Platform', 'CodeChef']],
    story: 'A 3-star rating on CodeChef, earned in its rated contests.' },
  flipkart: { title: 'GRiD 8.0 Semi-finalist', sub: 'Flipkart GRiD 8.0',
    chips: [['Event', 'GRiD 8.0'], ['Result', 'Semi-finalist']],
    story: 'Reached the semi-finals of Flipkart GRiD 8.0, Flipkart’s national engineering challenge for students.' },
  barclays: { title: 'Hack-O-Hire Finalist', sub: 'Barclays Hack-O-Hire, national finals',
    chips: [['Event', 'Hack-O-Hire'], ['Result', 'National finalist']],
    story: 'Made the national finals of Barclays Hack-O-Hire, Barclays’ hackathon for engineering students.' },
};
