const sqlite3 = require('sqlite3').verbose();
const path = require('path');
const fs = require('fs');

// In production (Render), use persistent disk mount; in dev, use project root
const dbDir = process.env.NODE_ENV === 'production' && fs.existsSync('/opt/render/project/src/data')
  ? '/opt/render/project/src/data'
  : path.resolve(__dirname, '..');
const dbPath = path.join(dbDir, 'sisaas.db');

// Instantiate SQLite database connection
let db = new sqlite3.Database(dbPath, (err) => {
  if (err) {
    console.error('Failed to connect to SQLite database file:', err);
  } else {
    console.log(`Connected to SQLite database at: ${dbPath}`);
  }
});

/**
 * Execute queries against SQLite database.
 * Emulates the PostgreSQL pg pool query syntax (query(text, params)) 
 * by mapping positional placeholders ($1, $2) to SQLite (?) format.
 * 
 * @param {string} text - SQL Query
 * @param {Array} params - Query Parameters
 * @returns {Promise<{rows: Array, rowCount: number}>}
 */
const query = (text, params = []) => {
  return new Promise((resolve, reject) => {
    // Translate PG parameters ($1, $2, ...) to SQLite positional parameters (?)
    const sqliteSql = text.replace(/\$(\d+)/g, '?');

    db.all(sqliteSql, params, (err, rows) => {
      if (err) {
        console.error(`SQLite Query Error:`, err.message, `\nQuery:`, sqliteSql);
        reject(err);
      } else {
        resolve({
          rows: rows || [],
          rowCount: rows ? rows.length : 0
        });
      }
    });
  });
};

// Backup and Recreate DB to solve hard conflicts
const backupAndRecreateDb = () => {
  try {
    console.warn('Recreating SQLite database to resolve conflicts...');
    
    // Close current connection
    db.close((err) => {
      if (err) {
        console.error('Failed to close database during recovery:', err);
      }

      // Rename conflicting file to back it up
      const backupPath = `${dbPath}.backup-${Date.now()}`;
      if (fs.existsSync(dbPath)) {
        try {
          fs.renameSync(dbPath, backupPath);
          console.log(`Conflict database backed up to: ${backupPath}`);
        } catch (renameErr) {
          console.error('Failed to rename conflicting database. Deleting it to recover:', renameErr);
          fs.unlinkSync(dbPath);
        }
      }

      // Re-establish fresh database file connection
      db = new sqlite3.Database(dbPath, (openErr) => {
        if (openErr) {
          console.error('Failed to open recreated database connection:', openErr);
        } else {
          console.log('Fresh SQLite database connection open.');
          
          // Re-load schema
          const schemaPath = path.resolve(__dirname, './schema.sql');
          if (fs.existsSync(schemaPath)) {
            const schemaSql = fs.readFileSync(schemaPath, 'utf8');
            db.exec(schemaSql, (execErr) => {
              if (execErr) {
                console.error('Failed to initialize fresh database schema:', execErr);
              } else {
                console.log('Fresh SQLite database schema loaded successfully.');
              }
            });
          }
        }
      });
    });
  } catch (recoveryErr) {
    console.error('Critical database recovery failure:', recoveryErr);
  }
};

// Automatic Database Initialization (Safely drops tables to prevent foreign key conflicts)
const initDatabase = () => {
  return new Promise((resolve, reject) => {
    try {
      const schemaPath = path.resolve(__dirname, './schema.sql');
      if (fs.existsSync(schemaPath)) {
        const schemaSql = fs.readFileSync(schemaPath, 'utf8');
        const seedDataPath = require.resolve('./seedData');
        delete require.cache[seedDataPath];
        const { SAVASAACHI_MATRIX_BLUEPRINT } = require('./seedData');
        
        db.serialize(() => {
          console.log('Safely cleaning old SISAAS tables and seeding Savasaachi Content Matrix steps...');
          
          // 1. Temporarily disable foreign keys to drop everything cleanly without constraint locks
          db.run("PRAGMA foreign_keys = OFF;");
          
          // 2. Drop all previous SISAAS tables that could cause foreign key issues
          db.run("DROP TABLE IF EXISTS users;");
          db.run("DROP TABLE IF EXISTS clients;");
          db.run("DROP TABLE IF EXISTS content_calendar;");
          db.run("DROP TABLE IF EXISTS tasks;");
          db.run("DROP TABLE IF EXISTS leads_crm;");
          db.run("DROP TABLE IF EXISTS roadmap_steps;");
          
          // 3. Load schema setup and seed steps
          db.exec(schemaSql, (execErr) => {
            if (execErr) {
              console.error('Database schema load error:', execErr.message);
              db.run("PRAGMA foreign_keys = ON;");
              backupAndRecreateDb();
              return reject(execErr);
            }

            // Prepared statement to insert the content matrix dataset
            const stmt = db.prepare(`
              INSERT OR REPLACE INTO roadmap_steps (
                day_number, phase, title, carousel_data, reel_1_data, reel_2_data, stories_data, completed_tasks
              ) VALUES (?, ?, ?, ?, ?, ?, ?, '[]')
            `);

            SAVASAACHI_MATRIX_BLUEPRINT.forEach((day) => {
              stmt.run(
                day.day_number,
                day.phase,
                day.title,
                JSON.stringify(day.carousel_data),
                JSON.stringify(day.reel_1_data),
                JSON.stringify(day.reel_2_data),
                JSON.stringify(day.stories_data)
              );
            });

            stmt.finalize((err) => {
              // 4. Re-enable foreign key constraints
              db.run("PRAGMA foreign_keys = ON;", (pragmaErr) => {
                if (err) {
                  console.error('Error finalising Content Matrix seeding:', err.message);
                  reject(err);
                } else {
                  console.log('Savasaachi 30-Day Content Matrix database successfully seeded with 30 distinct agency plans.');
                  resolve();
                }
              });
            });
          });
        });
      } else {
        console.warn('Warning: db/schema.sql file not found. Skipping auto-initialization.');
        resolve();
      }
    } catch (err) {
      console.error('Database schema initialization error:', err);
      reject(err);
    }
  });
};

// Run initialization
initDatabase();

module.exports = {
  query,
  initDatabase,
  
  /**
   * Close SQLite database connection
   */
  close: () => new Promise((resolve, reject) => {
    db.close((err) => {
      if (err) reject(err);
      else resolve();
    });
  })
};
