-- Kids' game 499 Assassin's Creed: new set-up picture (from the original card), hand-made animation, tidied text.
-- Ken 2026-12-12: kids' games live without review. YouTube kept in game_link.
update public.games set game_link = coalesce(game_link, game_video),
  game_image = 'https://coachsmart.app/drills/pictures/499-assassins-creed.png', game_video = 'https://coachsmart.app/drills/play.html?game=499',
  game_setup = $t$• Area: a triangular grid split into 3 equal zones, a goal at each corner
• Players: 3 teams; in each zone a keeper, 2 defenders and one assassin
• Equipment: 3 or 4 balls beside each goal$t$,
  game_how_to_play = $t$• Keepers and defenders stay in their own zone and protect their goal
• Each team's assassin carries a ball into another team's zone
• The assassin must be inside that zone to shoot; a goal is 1 point
• Defenders make it 2 v 1; 2 assassins can attack the same zone
• After each shot the assassin runs back to their own goal to reload with a new ball (3 or 4 shots each)
• Change the assassin each turn; the team with the most points after everyone has had a go wins$t$,
  game_variations = $t$• Free play: nobody is kept to a zone
• Make the grid bigger
• Put on more than one assassin per team$t$
 where game_id = 499;
select public.game_image_to_storage_wake(499);
