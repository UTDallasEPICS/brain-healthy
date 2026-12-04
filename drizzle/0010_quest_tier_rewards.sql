-- Quest tiers: easy quests reset daily, hard quests weekly, and one shared
-- wellness challenge a week. Data only — the schema is unchanged.
INSERT OR IGNORE INTO `reward_rules` (`id`, `action_code`, `coin_amount`, `enabled`) VALUES
	('seed-rule-quest-easy', 'QUEST_EASY', 5, true),
	('seed-rule-quest-hard', 'QUEST_HARD', 15, true),
	('seed-rule-wellness-challenge', 'WELLNESS_CHALLENGE', 20, true);
