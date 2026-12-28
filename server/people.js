// Everyone who lives in Tipsy City: names, jobs, personalities, and what they say.

export const TOWNSFOLK = [
  ['Marge Pickett', 'retired bus driver', 'grumpy'],
  ['Donny Two-Shoes', 'shoe salesman', 'shady'],
  ['Priya Lund', 'night nurse', 'tired'],
  ['Big Carl', 'pizza guy', 'friendly'],
  ['Tina Vance', 'tattoo artist', 'cool'],
  ['Walt Humphrey', 'mattress king', 'loud'],
  ['Gus Pappas', 'butcher', 'shady'],
  ['Lola Reyes', 'karaoke host', 'loud'],
  ['Kev', 'nobody knows', 'cool'],
  ['Nadia Brooks', 'dentist', 'nervous'],
  ['Old Pete', 'professional bench sitter', 'grumpy'],
  ['Sasha Cole', 'taxi driver', 'tired'],
  ['Benny Marsh', 'pet psychic', 'weird'],
  ['Rhonda Fitch', 'bank teller', 'nervous'],
  ['Milo Grant', 'gym owner', 'loud'],
  ['Yuki Tan', 'noodle chef', 'friendly'],
  ['Father Doug', 'part-time priest', 'weird'],
  ['Stacy Malone', 'wig stylist', 'cool'],
  ['Lenny Cruz', 'mechanic', 'shady'],
  ['Dot Willis', 'laundromat owner', 'friendly'],
  ['Omar Haddad', 'hotel clerk', 'tired'],
  ['Trish Bell', 'donut baker', 'friendly'],
  ['Hank Dobbs', 'bail bondsman', 'grumpy'],
  ['Zed', 'street magician', 'weird'],
  ['Carla Finn', 'news reporter', 'nervous'],
  ['Uncle Ray', 'somebody\'s uncle', 'friendly'],
];

export const COPS = ['Officer Dunn', 'Officer Mills', 'Sgt. Kowalski', 'Officer Park', 'Officer Boone', 'Officer Tate', 'Cpl. Ortiz', 'Officer Nash'];

export const LINES = {
  grumpy: ['What do you want?', 'My taxes pay for you, you know.', 'Keep walking.'],
  shady: ['You didn\'t see me here.', 'I got nothin\'. Today.', 'You off duty? Really off duty?'],
  tired: ['I\'ve been up for 19 hours.', 'Is it morning yet?', 'Coffee. Please.'],
  friendly: ['Hey! Good to see you out of uniform!', 'Tell Dale I said hi!', 'Stay safe out there, bud!'],
  cool: ['Sup.', 'Nice night.', 'You\'re alright, for a cop.'],
  loud: ['THERE THEY ARE! WAIT, WHO ARE YOU?', 'BIG NIGHT TONIGHT!', 'WOOO!'],
  nervous: ['Am I in trouble?!', 'I didn\'t do it. Whatever it is.', 'Is that thing loaded?'],
  weird: ['The pigeons know.', 'I dreamed about you. You were a boat.', 'Smell that? Thursday.'],
  cop: ['Enjoy your night off.', 'Stay out of trouble. For once.', 'Cap says hi. He\'s still mad.', 'Don\'t make me do paperwork.'],
  dale: ['Usual? Taps are busted tonight. Come back soon.', 'Rough shift, huh?', 'Whatever you did, I didn\'t see it.', 'Back room\'s open if you need it.'],
};

export const SHOUTS = {
  flee: ['AAAAH!', 'OH NO NO NO!', 'THEY\'VE GOT A GUN!', 'NOT TODAY!', 'HELP!'],
  call: ['Hello, police?!', 'Yeah, one of YOUR guys!', 'Send everybody!'],
  spot: ['HEY! STOP RIGHT THERE!', 'YOU\'RE COMING WITH ME!', 'SERIOUSLY?! AGAIN?!'],
  lost: ['Where\'d they go?', 'Spread out!', 'I had them...'],
  tased: ['BZZZZRRT!', 'GAAAHHHH!', 'WHYYYY!'],
  pee: ['...I peed.', 'Don\'t look at me.', 'It\'s water. IT\'S WATER.'],
};

const SKIN = ['#f1c9a5', '#e0ac7e', '#c68b5c', '#9a6440', '#6f4529', '#f6d7be'];
const HAIR = ['#2b1d16', '#5a3a22', '#a8702f', '#d9b36a', '#8c8c92', '#b0432e', '#3f3352'];
const SHIRT = ['#c4513f', '#3f76a8', '#d8a23a', '#4f8a5b', '#7a4f96', '#d6d2c8', '#2f3646', '#c97a9a', '#5aa39a'];
const PANTS = ['#2f3b57', '#4a4238', '#23232b', '#6b5b46', '#4b5a4a'];
const STYLES = ['short', 'long', 'bald', 'cap', 'bun', 'mohawk'];

export function randomLook(rnd) {
  const of = (list) => list[Math.floor(rnd() * list.length)];
  return {
    skin: of(SKIN), hair: of(HAIR), shirt: of(SHIRT), pants: of(PANTS), style: of(STYLES),
    size: Math.round((0.94 + rnd() * 0.12) * 100) / 100,
    wide: Math.round((0.9 + rnd() * 0.35) * 100) / 100,
  };
}

export const copLook = (rnd) => ({ ...randomLook(rnd), shirt: '#2b3f73', pants: '#1d2540', style: 'police' });
export const DALE_LOOK = { skin: '#e0ac7e', hair: '#8c8c92', shirt: '#5a6b4a', pants: '#3a332c', style: 'dale', size: 1.03, wide: 1.25 };

// Off-duty clothes for each player, so you can tell your friends apart.
export const PLAYER_SHIRTS = ['#d8553f', '#3f86c4', '#e0b03a', '#53a05f', '#9458b5', '#e08bb0'];
