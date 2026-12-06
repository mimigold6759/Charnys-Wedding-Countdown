import { forwardRef, useCallback, useEffect, useState } from "react";
import { collection, getDocs, deleteDoc, doc, query, orderBy } from "firebase/firestore";
import { db } from "../firebase";
import { toast } from "sonner";
import { Lock, Trash2, BookOpen } from "lucide-react";
import { GuestbookForm } from "./GuestbookForm";
import { openKeepsake } from "./Keepsake";
import { SongManager } from "./SongManager";
const ADMIN_PASS = "charny2027";

const WishCard = ({ entry, adminMode, onDelete }) => {
  const date = new Date(entry.created_at).toLocaleDateString(undefined, {
    year: "numeric",
    month: "long",
    day: "numeric",
  });
  return (
  <article
      data-testid="guestbook-wish-card"
      className="group relative overflow-hidden min-w-0 bg-white/80 backdrop-blur-md border border-white/80 shadow-[0_4px_24px_rgba(216,112,147,0.12)] p-5 transition-all duration-300 hover:shadow-[0_12px_36px_rgba(216,112,147,0.25)] hover:-translate-y-1"
    >
      {entry.photo_path && (
        <img
          data-testid="guestbook-wish-photo"
          src={entry.photo_path}
          alt={`from ${entry.name}`}
          loading="lazy"
          className="w-full object-cover mb-4 border-[6px] border-white outline outline-1 outline-[#E89FAD]/40 shadow-[0_4px_16px_rgba(216,112,147,0.2)]"
        />
      )}
      <p
        style={{ overflowWrap: "anywhere", wordBreak: "break-word" }}
        className="font-serif-display text-xl sm:text-2xl leading-snug text-[#3B1E28] mb-4"
      >
        “{entry.message}”
      </p>
      <footer className="flex items-end justify-between gap-3">
        <div>
          <p className="font-serif-display italic text-lg text-[#C75B80]">— {entry.name}</p>
          <p className="text-[10px] uppercase tracking-[0.2em] text-[#7A5965] mt-1 font-mono-digits">{date}</p>
        </div>
        {adminMode && (
          <button
            data-testid="guestbook-delete-button"
            onClick={() => onDelete(entry.id)}
            className="rounded-full border border-[#7A2E4B]/20 p-2 text-[#C75B80] hover:bg-[#7A2E4B] hover:text-white transition-colors duration-300"
            aria-label={`Delete wish from ${entry.name}`}
          >
            <Trash2 size={15} />
          </button>
        )}
      </footer>
    </article>
  );
};

export const Guestbook = forwardRef(function Guestbook(_, ref) {
  const [entries, setEntries] = useState([]);
  const [loading, setLoading] = useState(true);
  const [adminMode, setAdminMode] = useState(false);

  useEffect(() => {
    const loadEntries = async () => {
      try {
        const q = query(collection(db, "guestbook"), orderBy("created_at", "desc"));
        const snap = await getDocs(q);
        setEntries(snap.docs.map((d) => ({ id: d.id, ...d.data() })));
      } catch {
        toast.error("Could not load the guestbook");
      } finally {
        setLoading(false);
      }
    };
    loadEntries();

    const onAdminOn = () => setAdminMode(true);
    const onAdminOff = () => setAdminMode(false);
    window.addEventListener("evermore:admin-on", onAdminOn);
    window.addEventListener("evermore:admin-off", onAdminOff);
    return () => {
      window.removeEventListener("evermore:admin-on", onAdminOn);
      window.removeEventListener("evermore:admin-off", onAdminOff);
    };
  }, []);

  const onPosted = useCallback((entry) => {
    setEntries((prev) => [entry, ...prev]);
  }, []);

  const handleDelete = async (id) => {
    try {
      await deleteDoc(doc(db, "guestbook", id));
      setEntries((prev) => prev.filter((e) => e.id !== id));
      window.dispatchEvent(new CustomEvent("evermore:wish-deleted"));
      toast.success("Wish removed");
    } catch {
      toast.error("Could not delete wish");
    }
  };

  return (
    <section ref={ref} data-testid="guestbook-section" className="relative px-4 sm:px-8 lg:px-16 max-w-7xl mx-auto py-20 sm:py-28 md:py-36">
      <div className="reveal-on-scroll text-center mb-14 sm:mb-20">
        <h2 className="font-serif-display text-4xl sm:text-5xl md:text-6xl tracking-tight text-[#3B1E28]">
          Mazel Tov Wall
        </h2>
        <p className="mt-5 text-base sm:text-lg text-[#3B1E28]/70 max-w-xl mx-auto leading-relaxed">
          Leave a message, a memory, or a photo that will last long after the dancing ends.
        </p>
      </div>

      <div className="reveal-on-scroll mb-16 sm:mb-24">
        <GuestbookForm onPosted={onPosted} />
      </div>

      {loading ? (
        <p data-testid="guestbook-loading" className="text-center text-[#7A5965] font-serif-display italic text-xl">
          Gathering wishes…
        </p>
      ) : entries.length === 0 ? (
        <p data-testid="guestbook-empty" className="text-center font-serif-display italic text-2xl text-[#7A5965]">
          Be the first to leave a wish.
        </p>
      ) : (
        <div data-testid="guestbook-masonry-wall" className="reveal-on-scroll masonry">
          {entries.map((e) => (
            <WishCard key={e.id} entry={e} adminMode={adminMode} onDelete={handleDelete} />
          ))}
        </div>
      )}
    </section>
  );
});

export const AdminSignIn = ({ songs, onSongsChange }) => {
  const [adminMode, setAdminMode] = useState(false);
  const [showAdminPrompt, setShowAdminPrompt] = useState(false);
  const [password, setPassword] = useState("");

  const unlockAdmin = () => {
    if (password !== ADMIN_PASS) {
      toast.error("Incorrect password");
      return;
    }
    setAdminMode(true);
    setShowAdminPrompt(false);
    window.dispatchEvent(new CustomEvent("evermore:admin-on", { detail: password }));
    toast.success("Admin mode on — delete buttons are visible");
  };

  const exitAdmin = () => {
    setAdminMode(false);
    setPassword("");
    window.dispatchEvent(new CustomEvent("evermore:admin-off"));
  };

  const downloadKeepsake = async () => {
    try {
      const q = query(collection(db, "guestbook"), orderBy("created_at", "desc"));
      const snap = await getDocs(q);
      const data = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
      openKeepsake(data, "");
    } catch {
      toast.error("Could not build the keepsake");
    }
  };

  return (
    <div data-testid="admin-signin-section" className="text-center pb-16 sm:pb-20">
      {!adminMode && !showAdminPrompt && (
        <button
          data-testid="admin-mode-toggle"
          onClick={() => setShowAdminPrompt(true)}
          className="inline-flex items-center gap-2 text-xs uppercase tracking-[0.25em] text-[#7A5965] hover:text-[#7A2E4B] transition-colors duration-300"
        >
          <Lock size={13} /> Sign in
        </button>
      )}
      {showAdminPrompt && !adminMode && (
        <div data-testid="admin-password-form" className="inline-flex items-center gap-3 bg-white/80 backdrop-blur-md border border-[#E89FAD]/30 p-3 pl-5">
          <input
            data-testid="admin-password-input"
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && unlockAdmin()}
            placeholder="Password"
            className="bg-transparent outline-none text-sm text-[#3B1E28] placeholder:text-[#7A5965]"
          />
          <button
            data-testid="admin-unlock-button"
            onClick={unlockAdmin}
            className="rounded-full bg-[#7A2E4B] px-5 py-2 text-xs uppercase tracking-[0.2em] text-white hover:bg-[#C75B80] transition-colors"
          >
            Unlock
          </button>
        </div>
      )}
      {adminMode && (
        <>
          <div data-testid="admin-mode-active" className="inline-flex items-center gap-4">
            <p className="text-xs uppercase tracking-[0.25em] text-[#D87093]">
              Admin mode — hover a wish to remove it
            </p>
            <button
              data-testid="admin-exit-button"
              onClick={exitAdmin}
              className="text-xs uppercase tracking-[0.25em] text-[#7A5965] underline underline-offset-4 hover:text-[#7A2E4B] transition-colors duration-300"
            >
              Exit
            </button>
          </div>
          <SongManager songs={songs} onSongsChange={onSongsChange} />
          <div className="mt-4 flex justify-center">
            <button
              data-testid="download-keepsake-button"
              onClick={downloadKeepsake}
              className="inline-flex items-center gap-2 rounded-full border border-[#7A2E4B]/20 bg-white/80 px-5 py-2.5 text-xs uppercase tracking-[0.2em] text-[#7A2E4B] hover:bg-[#7A2E4B] hover:text-white transition-colors"
            >
              <BookOpen size={14} /> Download Keepsake
            </button>
          </div>
        </>
      )}
    </div>
  );
};
