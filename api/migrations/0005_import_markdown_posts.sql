-- Moves the 11 posts that were Markdown files in content/posts/ into the
-- posts table (docs/posts-decision.md). Generated once by the import script
-- that came with the posts API; that script and the Markdown files are gone
-- now, and this migration is where those posts live in the repository.
-- Each post keeps its address and date. A migration runs once per database,
-- so a post deleted later from the admin page never comes back.
-- hard_breaks is 0: these were written as plain Markdown paragraphs.
-- body_html is empty and is filled in the first time a post is read.

INSERT INTO posts (slug, title, summary, body, body_html, hard_breaks, photos, created_at, updated_at) VALUES ('breaking-bad', 'Breaking Bad, from a true fan', 'A chemistry teacher, a cancer diagnosis and a $737,000 plan. Why I love Breaking Bad, and the scenes that prove I''m a true fan.', '*Spoilers for the whole show, all five seasons.*

Breaking Bad ran on AMC from 2008 to 2013. Vince Gilligan created it, Bryan
Cranston plays Walter White and Aaron Paul plays Jesse Pinkman.

What I love most is how carefully everything is shown. Walt is so talented,
and cancer turns him into a money machine. The show is funny, it''s
heartbreaking, and the chemistry (literally) is top notch.

## The people

Hank is my number one. He''s a truly righteous man. Then there''s Jesse, Walt
himself ("I am the one who knocks"), Saul Goodman, Jesse''s friends Badger and
Skinny Pete, and Todd, who is so stupid, hahaha.

And Gus Fring, an iconic character. Giancarlo Esposito plays him, the same
actor who plays Stan Edgar, the head-popping girl''s foster father, in
[The Boys](/#fav-the-boys). Excellent acting.

## How it starts

The very first scene is still the funniest: Walt in his underwear in the
desert, hearing sirens and thinking it''s the police. It''s fire trucks. Scared
sh\*tless, hahaha.

Then Walt does the maths. He needs $737,000 so his family is financially free
after he''s gone, and everything grows out of that number.

The show was gory and creepy from the start, too. Season 2 keeps opening on a
pink teddy bear missing an eye, and those openings were scary.

## The funny ones

- "Yeah, science!" And "Wiiire!"
- Walt walking naked into a store to fake a fugue state.
- Jesse''s story about the wooden box he made and traded for weed.
- Saul pitching Jesse a nail salon to launder his money.
- Skyler calling Jesse and getting his voicemail: "Yo yo yo, 1-4-8-3 to the 3
  to the 6 to the 9… what up, biatch!" Hilarious.
- Once Walt knows about Skyler and Ted, he hurls a huge potted plant at the
  window of Ted''s office… and it bounces right off.
- Badger and Skinny Pete "helping" Walt as sharpshooters with laser pointers.
  The funniest scene ever.

## The heartbreaking ones

- The iconic RV belonged to Combo''s mom, and Combo gets shot by a kid,
  Tomás. So heartbreaking.
- Walt letting Jane die when he could have helped her, because he wanted
  Jesse to stay with him.
- Ozymandias: Walt crying, and poor Jesse kept captive by the Nazis.
- Andrea, Brock''s mom, shot by Todd in front of Jesse because he tried to
  escape.

## The music

"Stay out of my territory" hits even harder with "DLZ" by TV on the Radio
playing.

And my favourite song from the show is "Negro y Azul: The Ballad of
Heisenberg" by Los Cuates de Sinaloa. A whole episode in season 2 is named
after it, and it opens with the band singing about Heisenberg. He got his own
narcocorrido! It''s one of my
[favourite songs](/#fav-negro-y-azul), too.

## The ending

Walt building a robot machine gun for his revenge. Fu\*\*ing cool.

The pictures and my full list of favourite scenes are on
[my Breaking Bad card](/#fav-breaking-bad) in the Favorites
tab.', NULL, 0, '[]', '2026-12-09T00:40:00+05:45', '2026-12-09T00:40:00+05:45') ON CONFLICT (slug) DO NOTHING;
INSERT INTO posts (slug, title, summary, body, body_html, hard_breaks, photos, created_at, updated_at) VALUES ('cartoons', 'The cartoons I grew up with', 'Courage the Cowardly Dog, Johnny Bravo and We Bare Bears. The cartoons I grew up with, and why I still love them.', 'Three Cartoon Network shows, from three different times in my life.

## Courage the Cowardly Dog

Created by John R. Dilworth, it ran from 1999 to 2002. It''s creepy, fun and
heartwarming all at the same time. Looking back, the imagery was way too gory
for a kids'' show, yet I loved it growing up, and I still watch it today.

## Johnny Bravo

Created by Van Partible, it ran from 1997 to 2004. Johnny was just cool:
stupid and handsome at the same time, and I genuinely admired his naivety.

## We Bare Bears

Created by Daniel Chong, it ran from 2015 to 2019. I watched it from 9th grade
to 11th, so it feels cozy and homey to me.

The drawing style, the California setting and the Golden Gate Bridge were so
calming. I loved Panda always chatting on his phone, and the backstories of
the three brothers: Ice Bear''s training with his master, Grizz''s rescue and
Panda''s past.

All three are on the [Cartoons cards](/#fav-cartoons) in the
Favorites tab, with links to watch them.', NULL, 0, '[]', '2026-12-09T00:15:00+05:45', '2026-12-09T00:15:00+05:45') ON CONFLICT (slug) DO NOTHING;
INSERT INTO posts (slug, title, summary, body, body_html, hard_breaks, photos, created_at, updated_at) VALUES ('dream-bikes', 'My three dream bikes', 'A do-it-all beast, pure speed and raw muscle. The KTM 1390 Super Adventure S EVO, the Yamaha YZF-R1 and the Triumph Rocket 3 R.', 'For now I commute on a second-hand Bajaj Pulsar 150 (it even has its own My
Vehicle tab). These are the three bikes I dream about.

## KTM 1390 Super Adventure S EVO

A do-it-all beast. Superbike power on a bike that can cross a whole country,
with radar cruise control straight out of the future. Tall, orange and
aggressive, it looks ready for anything.

The 1,350 cc V-twin makes 173 PS and 145 Nm. WP semi-active suspension, with
220 mm of travel, reads the road in real time to balance sharp cornering with
comfort on the highway, and the front radar comes as standard. With a 23 L
tank, it can go a long way between stops.

## Yamaha YZF-R1

It''s the speed and that slick, sharp design. A MotoGP bike made for the road.

The secret is the crossplane crankshaft from MotoGP. Its uneven firing order
gives strong, linear torque and a deep growl instead of the scream of other
superbikes. The 998 cc inline-four makes 200 PS, and a 6-axis IMU measures
pitch, roll and yaw to run slide control, wheelie control and cornering ABS.

## Triumph Rocket 3 R

Bulky, raw muscle. It has the biggest engine of any production bike: a
2,458 cc triple with 221 Nm of torque, and it hits 60 mph in 2.73 seconds.

It looks like a monster, but it handles like a much smaller bike. The
aluminium frame, shaft drive and Brembo Stylema brakes let it carve corners
despite its size, its huge rear tyre and its 291 kg dry weight. Mine would be
in Korosi Red.

The full specs, pictures and each maker''s official page are on the
[Dream bikes cards](/#fav-bikes) in the Favorites tab.', NULL, 0, '[]', '2026-12-09T00:20:00+05:45', '2026-12-09T00:20:00+05:45') ON CONFLICT (slug) DO NOTHING;
INSERT INTO posts (slug, title, summary, body, body_html, hard_breaks, photos, created_at, updated_at) VALUES ('dream-cars', 'My three dream cars', 'One is sexy, one looks mean, and one is pure raw power. The McLaren P1, the Koenigsegg Regera in Naked Carbon and the Ford F-150 Raptor R.', 'One is sexy, one looks mean, and one is pure raw power.

## McLaren P1

The Weeknd''s orange P1, the car he name-drops in "Starboy". It''s just sexy:
low, wide and curvy, like it''s moving even when it''s parked.

Under the skin it''s Formula 1–derived hybrid tech. A 3.8 L twin-turbo V8 and
an electric motor make 903 hp together, and the motor fills every gap in turbo
lag, so the throttle answers instantly. You press, it goes: 0 to 100 km/h in
2.8 seconds.

The aerodynamics move, too. The front flaps and the big rear wing reshape the
car at speed for up to 600 kg of downforce, or lie flat in DRS mode for pure
straight-line speed. McLaren made only 375 of them.

## Koenigsegg Regera, Naked Carbon

No paint, no clear coat, just raw carbon that looks carved out of dark metal.
It looks mean.

Naked Carbon means the thin epoxy layer is polished away by hand to show the
raw weave. That saves about 20 kg and makes the body more resistant to
scratches and chips.

Then there''s the power: over 1,500 hp combined from a 5.0 L twin-turbo V8 and
three electric motors (the V8 alone makes 1,100 hp), and no gearbox at all.
Koenigsegg Direct Drive uses a single fixed gear, so it''s one long, endless
pull, all the way to about 400 km/h.

## Ford F-150 Raptor R

Big, bulky and loud. A full-size truck that flies over sand dunes like a
desert racer. That''s raw power, and it doesn''t care if there''s a road or not.

It''s Baja trophy-truck hardware straight from the factory: a 5.2 L
supercharged V8 with 720 hp, FOX Live Valve internal-bypass shocks that keep
adjusting over brutal terrain, a wide off-road stance and 37-inch tyres.

The full specs, pictures and each maker''s official page are on the
[Dream cars cards](/#fav-cars) in the Favorites tab.', NULL, 0, '[]', '2026-12-09T00:25:00+05:45', '2026-12-09T00:25:00+05:45') ON CONFLICT (slug) DO NOTHING;
INSERT INTO posts (slug, title, summary, body, body_html, hard_breaks, photos, created_at, updated_at) VALUES ('how-khanalchess-ships', 'How KhanalChess ships a change', 'Every change goes through six checks, deploys itself to AWS without stored keys, and can be rolled back with a workflow called Banana.', 'Every change to KhanalChess is a small pull request, and nothing reaches main
until six checks pass: the tests against a real PostgreSQL, the linter, the
Docker build on x86 and on ARM, the frontend checks, and a scan for committed
secrets.

After a squash merge:

1. The API and frontend images are built for amd64 and arm64 and published to
   GHCR.
2. GitHub Actions signs in to AWS through OIDC, with a one-hour role and no
   stored keys.
3. It deploys that exact commit through SSM, waits until /version reports
   it, then smoke tests /health and /health/db.

If something goes wrong, a workflow called Banana rolls back to an earlier
commit the same way. UptimeRobot checks /health/db every five minutes and
emails me when it fails.

I also proved the gates work by breaking them on purpose. Pull requests #13,
#16 and #26 broke a test, the linter and the smoke test, were never merged,
and stay closed as evidence.', NULL, 0, '[]', '2026-12-15T20:10:00+05:45', '2026-12-15T20:10:00+05:45') ON CONFLICT (slug) DO NOTHING;
INSERT INTO posts (slug, title, summary, body, body_html, hard_breaks, photos, created_at, updated_at) VALUES ('how-this-site-is-built', 'How this site is built, for free', 'My whole website costs nothing to run. Here is the stack: a free .com.np domain, Cloudflare for DNS, Hugo to build the pages and GitHub Actions to publish them on GitHub Pages.', 'This website costs **रु 0 a year** to run. Here is how it fits together.

## The domain

Nepali citizens can get a `.com.np` domain **for free** from Mercantile at
register.com.np. You send a scan of your citizenship and a short cover letter,
and the domain usually gets approved within a few days.

Two lessons from my own application. The name has to match your citizenship:
nischalkh.com.np was turned down, so this site lives at khanal-nischal.com.np.
And keep file names plain, like `CoverLetter.jpg`: a name with spaces, dots
or dashes gets the request rejected.

## DNS with Cloudflare

**Cloudflare''s free plan** runs the DNS. It answers the question "where does
khanal-nischal.com.np live?" and points visitors to GitHub Pages.

## Hugo

**Hugo** turns simple files into a full website. My job history, skills and
projects live in small YAML files, and Hugo puts them into the page layout.

## Posts

I write posts from the site itself, like on Facebook: text, photos and links.
A small **Cloudflare Worker** saves them in a free **D1** database and keeps
the photos in **R2**. Only my GitHub account can sign in to post.

## GitHub Actions and GitHub Pages

Every time I push to the `main` branch or write a post, a **GitHub Actions**
workflow builds the site with Hugo and publishes it to GitHub Pages, which also
gives it **free HTTPS**. No server to look after, nothing to pay.

That is the whole pipeline: **write, and the site updates itself**.', NULL, 0, '[]', '2026-12-08T00:00:00+05:45', '2026-12-08T00:00:00+05:45') ON CONFLICT (slug) DO NOTHING;
INSERT INTO posts (slug, title, summary, body, body_html, hard_breaks, photos, created_at, updated_at) VALUES ('khanalchess-is-live', 'KhanalChess is live', 'My final-year project is live at khanalchess.com. Play KhanalBot, solve puzzles made from real mistakes, and play your friends online.', 'On 11 November 2026 I started KhanalChess as a personal challenge: take an
idea from my head to a deployed product, one small reviewed change at a time.
Today it is live at [khanalchess.com](https://khanalchess.com).

What you can do there:

- Play KhanalBot at Easy, Medium or Hard, in rated games that move your Elo
  rating.
- Solve puzzles made from real mistakes in Stockfish games, with hints, a
  streak and a daily puzzle.
- Challenge a friend with a link or a QR code and play live, with clocks,
  chat, draw offers and rematches.
- Step through any finished game, try your own lines, and ask KhanalBot for
  its move on the analysis board.
- Add friends, climb the leaderboard, and pick a theme, including Midnight
  Croissant 1 to 5, Halloween and Christmas.

From 1 January 2027 there are two plans: Free, with 5 new puzzles a day plus
the daily puzzle, and Pro, with unlimited puzzles.

You sign in with your Google account, and anyone can join.', NULL, 0, '[]', '2026-12-15T20:00:00+05:45', '2026-12-15T20:00:00+05:45') ON CONFLICT (slug) DO NOTHING;
INSERT INTO posts (slug, title, summary, body, body_html, hard_breaks, photos, created_at, updated_at) VALUES ('khanalchess-on-aws', 'KhanalChess moved to AWS', 'The free Render database was about to expire, so I moved the whole app to AWS in Sydney, built with Terraform.', 'The free Render database was due to expire at the end of December, so I moved
KhanalChess to AWS in Sydney, built with Terraform. The API and the database
moved on 10 December 2026, and the frontend followed on 13 December. Nothing
runs on Render any more.

What it runs on:

- A VPC with one public and two private subnets, and no NAT gateway.
- RDS PostgreSQL 17, encrypted and not public. Only the API''s security group
  can reach its port.
- One EC2 t4g.micro (ARM) for the API, with no SSH key and no port 22. Shell
  access goes through SSM Session Manager.
- Secrets in SSM Parameter Store. The server can read exactly three of them,
  and the database password never enters the Terraform state.
- Caddy in front, with free Let''s Encrypt certificates for khanalchess.com and
  api.khanalchess.com.

It costs about $34 a month (the server $13.31, the database $21.01), paid from
AWS credits for now.', NULL, 0, '[]', '2026-12-15T20:05:00+05:45', '2026-12-15T20:05:00+05:45') ON CONFLICT (slug) DO NOTHING;
INSERT INTO posts (slug, title, summary, body, body_html, hard_breaks, photos, created_at, updated_at) VALUES ('peaky-blinders', 'Peaky Blinders: Tommy, Alfie and that accent', 'Arthur saying "Peaky Bloinders" got me first. Then Tommy Shelby''s war that never left his head. Why I love Peaky Blinders, and my favourite scenes.', '*Spoilers for all six series.*

Peaky Blinders is a BBC drama created by Steven Knight. It ran for six series,
from 2013 to 2022, and follows the Shelby family''s gang in Birmingham after
the First World War, with Cillian Murphy as Tommy Shelby.

First of all, Arthur saying "Peaky Bloinders" in that Brummie accent, hahaha.
I love the Birmingham accent.

## Tommy''s war

Then there are Tommy''s visions and his mental war. The war never left his
head, and no matter how much he earns, the hole in his heart never fills.

You understand it in "In the Bleak Midwinter": Tommy''s story of being trapped
in the tunnels in the war, and the claustrophobia he has had ever since.

## The people

- **Ada Shelby**, one of my favourites.
- **Oswald Mosley**. Sam Claflin plays the villain perfectly.
- **Alfie Solomons**, the clever Jewish gangster. Tom Hardy is excellent in
  the role.
- **Luca Changretta** and his vengeance. An excellent character, played by
  Adrien Brody, who also played Szpilman in The Pianist. Handsome guy.

## My favourite scenes

- Tommy''s iconic walk, with his arms all the way wide.
- After the Derby: Tommy about to be shot, smoking what should be his last
  cigarette and talking about a girl… then he gets a lifeline.
- Churchill''s cigar, so fat, hahaha.
- Brilliant Chang''s opium standoff in the Garrison, ending with Finn''s
  trousers getting checked to see if he''d peed himself. F\*\*\*ing hilarious.
- Tommy at his own wedding: "No f\*\*\*ing fighting!"
- The rally where they''re about to shoot Mosley, but their sniper gets killed
  first.
- The season 5 ending, with Tommy holding a gun to his head in front of Grace
  and the black horse. Nearly gave me a heart attack.
- Tommy blowing up his own house in the final episode.

And the heartbreaking ones: John''s death, Grace''s death, and Arthur killing
that poor boy in the boxing ring in his rage.

The pictures are on [my Peaky Blinders card](/#fav-peaky-blinders) in the Favorites tab.', NULL, 0, '[]', '2026-12-09T00:30:00+05:45', '2026-12-09T00:30:00+05:45') ON CONFLICT (slug) DO NOTHING;
INSERT INTO posts (slug, title, summary, body, body_html, hard_breaks, photos, created_at, updated_at) VALUES ('songs', 'Five songs I keep coming back to', 'A fake ''80s track, a real one, two songs by Albatross (one with my name in it) and Heisenberg''s own narcocorrido. The five songs I keep coming back to.', '## Instant Crush, by Daft Punk featuring Julian Casablancas

It has an early ''80s vibe, and Daft Punk made it feel so real that when I
first heard it, I thought it was an actual ''80s track. It came out in 2013, on
Random Access Memories.

[Play it from my Songs list](/#fav-instant-crush)

## Golden Brown, by The Stranglers

This one really is from the early ''80s. It''s just cool, especially its double
meaning: it could be about heroin, or about love.

[Play it from my Songs list](/#fav-golden-brown)

## म र मलाई (Ma Ra Malai), by Albatross

The title means "me and for me". It carries a strong vibe of self-love and an
unbreakable mindset.

[Play it from my Songs list](/#fav-ma-ra-malai)

## निश्चल (Nischal), by Albatross

यो गीतमा मेरो नाम छ। जति पटक सुने पनि यसको भाइब उस्तै लाग्छ।

It has my name in it, and no matter how many times I listen, the vibe stays
the same.

[Play it from my Songs list](/#fav-nischal)

## Negro y Azul: The Ballad of Heisenberg, by Los Cuates de Sinaloa

My favourite song from [Breaking Bad](/#fav-breaking-bad). A
whole episode in season 2 is named after it, and it opens with the band
singing about Heisenberg. He got his own narcocorrido!

[Play it from my Songs list](/#fav-negro-y-azul)', NULL, 0, '[]', '2026-12-09T00:10:00+05:45', '2026-12-09T00:10:00+05:45') ON CONFLICT (slug) DO NOTHING;
INSERT INTO posts (slug, title, summary, body, body_html, hard_breaks, photos, created_at, updated_at) VALUES ('the-boys', 'The Boys: funny, heartbreaking and cool', 'Superheroes who are the bad guys. Why The Boys is funny, heartbreaking and cool all at once, and why A-Train has the best story in it.', '*Spoilers ahead, up to the final season.*

The Boys is Prime Video''s superhero show where the superheroes are the bad
guys. It''s based on the comic by Garth Ennis and Darick Robertson, and it
first came out in 2019.

It''s funny, heartbreaking and cool all at the same time, with plenty of
violence and plenty of humour.

## My favourites

**Billy Butcher**, played by Karl Urban. "Oi, Hughieee!" Enough said.

**Kimiko**, who is cute and horrifying at the same time.

**Soldier Boy**, with that nuclear blast from his chest.

**Frenchie** is hilarious and always high. And his name is a bit racist: he''s
French, so… Frenchie, hahaha.

**The Deep** and his love affair with an octopus. Weirdly cute.

## A-Train

A-Train has the best character development in the show. He starts out evil:
in the very first episode, he runs straight through Hughie''s girlfriend,
Robin.

Then he slowly turns good. The moment he rushes Mother''s Milk to the
hospital, a little kid looks at him like a real hero, and that''s when he truly
changes. He died a hero.

## One more thing

Stan Edgar, the head-popping girl''s foster father, is played by Giancarlo
Esposito, who is also Gus Fring in
[Breaking Bad](/#fav-breaking-bad).

The pictures are on [my The Boys card](/#fav-the-boys) in the
Favorites tab.', NULL, 0, '[]', '2026-12-09T00:35:00+05:45', '2026-12-09T00:35:00+05:45') ON CONFLICT (slug) DO NOTHING;
