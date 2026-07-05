-- SQLite Schema for Savasaachi Step Guide - Content Matrix Edition

DROP TABLE IF EXISTS roadmap_steps;

CREATE TABLE IF NOT EXISTS roadmap_steps (
    day_number INTEGER PRIMARY KEY CHECK (day_number BETWEEN 1 AND 30),
    phase TEXT NOT NULL,
    title TEXT NOT NULL,
    status TEXT DEFAULT 'Pending',
    carousel_data TEXT NOT NULL,  -- JSON Object: { title, slides: [] }
    reel_1_data TEXT NOT NULL,    -- JSON Object: { title, hook, visuals, script, cta }
    reel_2_data TEXT NOT NULL,    -- JSON Object: { title, hook, visuals, script, cta }
    stories_data TEXT NOT NULL,   -- JSON Object: { story_1, story_2, story_3, story_4, story_5 }
    completed_tasks TEXT DEFAULT '[]', -- JSON Array of task keys: e.g. ["carousel", "reel_1"]
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
);
