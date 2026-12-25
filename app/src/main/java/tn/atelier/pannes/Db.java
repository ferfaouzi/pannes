package tn.atelier.pannes;

import android.content.ContentValues;
import android.content.Context;
import android.database.Cursor;
import android.database.SQLException;
import android.database.sqlite.*;
import org.json.*;

/** Base SQLite locale. Une ligne par fiche : kind + id, le contenu en JSON, et l'état de synchronisation. */
class Db extends SQLiteOpenHelper {
    static final String NAME = "insta.db";

    Db(Context c) { super(c, NAME, null, 1); }

    @Override public void onConfigure(SQLiteDatabase d) { d.enableWriteAheadLogging(); }

    @Override public void onCreate(SQLiteDatabase d) {
        d.execSQL("CREATE TABLE docs(kind TEXT NOT NULL, id TEXT NOT NULL, data TEXT NOT NULL, rev INTEGER NOT NULL DEFAULT 0, base TEXT, dirty INTEGER NOT NULL DEFAULT 0, author TEXT, updated INTEGER NOT NULL, PRIMARY KEY(kind,id))");
        d.execSQL("CREATE INDEX docs_dirty ON docs(dirty)");
        d.execSQL("CREATE TABLE photos(id TEXT PRIMARY KEY, dirty INTEGER NOT NULL DEFAULT 1, created INTEGER NOT NULL)");
        d.execSQL("CREATE TABLE meta(k TEXT PRIMARY KEY, v TEXT)");
    }

    @Override public void onUpgrade(SQLiteDatabase d, int a, int b) { }

    /** rows: [[kind,id,data,rev,base,dirty,author],…] ; tout est écrit, ou rien. */
    boolean commit(String json, boolean wipe) {
        SQLiteDatabase d = getWritableDatabase();
        d.beginTransaction();
        try {
            if (wipe) d.delete("docs", null, null);
            JSONArray rows = new JSONArray(json);
            for (int i = 0; i < rows.length(); i++) {
                JSONArray r = rows.getJSONArray(i);
                ContentValues v = new ContentValues();
                v.put("kind", r.getString(0));
                v.put("id", r.getString(1));
                v.put("data", r.getString(2));
                v.put("rev", r.getLong(3));
                if (r.isNull(4)) v.putNull("base"); else v.put("base", r.getString(4));
                v.put("dirty", r.getInt(5));
                if (r.isNull(6)) v.putNull("author"); else v.put("author", r.getString(6));
                v.put("updated", System.currentTimeMillis());
                if (d.insertWithOnConflict("docs", null, v, SQLiteDatabase.CONFLICT_REPLACE) < 0) return false;
            }
            d.setTransactionSuccessful();
            return true;
        } catch (Exception e) {
            return false;
        } finally {
            try { d.endTransaction(); } catch (SQLException e) { return false; }
        }
    }

    /** Lecture par paquets d'environ 1 Mo pour ne pas dépasser la mémoire du pont JavaScript. */
    String page(long after) throws JSONException {
        JSONArray rows = new JSONArray();
        long last = after;
        int size = 0;
        Cursor c = getReadableDatabase().rawQuery("SELECT rowid,kind,id,data,rev,base,dirty,author FROM docs WHERE rowid>? ORDER BY rowid LIMIT 2000", new String[]{String.valueOf(after)});
        try {
            while (c.moveToNext() && size < 1000000) {
                JSONArray r = new JSONArray();
                r.put(c.getString(1)).put(c.getString(2)).put(c.getString(3)).put(c.getLong(4));
                r.put(c.isNull(5) ? JSONObject.NULL : c.getString(5)).put(c.getInt(6)).put(c.isNull(7) ? JSONObject.NULL : c.getString(7));
                rows.put(r);
                size += c.getString(3).length();
                last = c.getLong(0);
            }
        } finally { c.close(); }
        return new JSONObject().put("rows", rows).put("last", last).toString();
    }

    String meta(String k) {
        Cursor c = getReadableDatabase().rawQuery("SELECT v FROM meta WHERE k=?", new String[]{k});
        try { return c.moveToFirst() ? c.getString(0) : ""; } finally { c.close(); }
    }

    boolean setMeta(String k, String v) {
        ContentValues x = new ContentValues();
        x.put("k", k);
        x.put("v", v);
        return getWritableDatabase().insertWithOnConflict("meta", null, x, SQLiteDatabase.CONFLICT_REPLACE) >= 0;
    }

    boolean addPhoto(String id, int dirty) {
        ContentValues x = new ContentValues();
        x.put("id", id);
        x.put("dirty", dirty);
        x.put("created", System.currentTimeMillis());
        return getWritableDatabase().insertWithOnConflict("photos", null, x, SQLiteDatabase.CONFLICT_REPLACE) >= 0;
    }

    String photos(boolean onlyDirty) {
        JSONArray a = new JSONArray();
        Cursor c = getReadableDatabase().rawQuery("SELECT id FROM photos" + (onlyDirty ? " WHERE dirty=1" : "") + " ORDER BY created", null);
        try { while (c.moveToNext()) a.put(c.getString(0)); } finally { c.close(); }
        return a.toString();
    }
}
