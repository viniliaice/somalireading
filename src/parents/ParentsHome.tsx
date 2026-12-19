import { useEffect, useRef, useState, type MouseEvent } from 'react';
import {
  ArrowRight, BookOpen, Check, ChevronDown, ChevronLeft, ChevronRight, CreditCard, Feather, GraduationCap,
  Headphones, Layers, Map, Menu, Mic, PenLine, Smartphone,
  Star, User, UserPlus, X,
} from 'lucide-react';
import { books as libraryBooks } from '../books/index';
import { stages, schoolTotals } from '../curriculum/index';
import { BILLING_PERIOD, CURRENCY, PLANS, PLAN_ACCESS_IDS, formatPrice, type Plan } from './pricing';
import { useAuth } from '../auth/AuthContext';
import { useAccessStatus } from '../access/useAccessStatus';
import { sampleCards, samplePath, takeReturnSection, TRY_SECTION_ID } from '../try/meta';
import BlendWord from '../BlendWord';
import { Emoji } from '../school/activities';
import PhonicsDemo from './PhonicsDemo';
import GrammarDemo from './GrammarDemo';
import LessonPreview from './LessonPreview';
import './parents.css';

/* ── helpers ─────────────────────────────────────────────────────────── */

function useReveal() {
  useEffect(() => {
    const els = Array.from(document.querySelectorAll<HTMLElement>('.rv'));
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      els.forEach(el => el.classList.add('in'));
      return;
    }
    const io = new IntersectionObserver(entries => {
      for (const e of entries) if (e.isIntersecting) {
        e.target.classList.add('in');
        io.unobserve(e.target);
      }
    }, { threshold: 0.08 });
    els.forEach(el => io.observe(el));
    return () => io.disconnect();
  }, []);
}

/** Coming back from a sample lesson: jump straight to the section it was opened from. */
function useReturnToSection() {
  useEffect(() => {
    const id = takeReturnSection();
    const el = id ? document.getElementById(id) : null;
    if (!el) return;
    el.querySelectorAll('.rv').forEach(r => r.classList.add('in'));
    el.scrollIntoView({ behavior: 'auto', block: 'start' });
  }, []);
}

const emojiSrc = (symbol: string) =>
  `/emoji/${Array.from(symbol).filter(c => c.codePointAt(0) !== 0xfe0f).map(c => c.codePointAt(0)!.toString(16)).join('-')}.svg`;

const scrollToId = (id: string) => document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });

/** In-page anchor: never change the hash (any non-`#/` hash routes into the school app). */
const jump = (id: string) => (e: MouseEvent) => { e.preventDefault(); scrollToId(id); };

type Intent = { checkout: Plan };

const SPEAKING_STAGE = stages[3] ?? stages[0];
const READING_STAGE = stages[2] ?? stages[0];
const WRITING_STAGE = stages[5] ?? stages[0];

/* ── page ────────────────────────────────────────────────────────────── */

export function ParentsHome() {
  useReveal();
  useReturnToSection();
  const [menuOpen, setMenuOpen] = useState(false);
  const [intent, setIntent] = useState<Intent | null>(null);
  const { user, loading: authLoading, signOut } = useAuth();
  const totals = schoolTotals();
  const covers = [libraryBooks[0], libraryBooks[4], libraryBooks[9]].filter(Boolean);
  const displayName = user
    ? (typeof user.user_metadata?.full_name === 'string' && user.user_metadata.full_name.trim()
        || user.email?.split('@')[0] || 'Arday')
    : '';

  const navLink = (label: string, href?: string, onClick?: () => void) => (
    <a
      className="ph-navlink"
      href={href ?? '#/'}
      onClick={e => {
        if (onClick) { e.preventDefault(); onClick(); }
        setMenuOpen(false);
      }}
    >{label}</a>
  );

  return (
    <div className="ph-page">
      {/* navigation */}
      <header className="ph-header">
        <a className="ph-brand" href="#/">
          <span className="ph-logo"><GraduationCap size={22} /></span>
          <span>SomaliReading<small>BARO AF-SOOMAALI · AKHRI · HADAL · FAHAM</small></span>
        </a>
        <nav className={`ph-nav ${menuOpen ? 'open' : ''}`} aria-label="Bogagga">
          {navLink('Home', '#/', () => window.scrollTo({ top: 0, behavior: 'smooth' }))}
          {navLink('Try a Lesson', '#cashar', () => scrollToId('cashar'))}
          {navLink('Learn Somali', '#/dugsi')}
          {navLink('Reading Books', '#/books')}
          {navLink('Speaking', `#/stage/${SPEAKING_STAGE.id}`)}
          {navLink('Phonics', '#/xaraf')}
          {navLink('Somali Literature', '#/xaraf?view=culture')}
          {navLink('Pricing', '#/', () => scrollToId('qiimaha'))}
        </nav>
        <div className="ph-nav-cta">
          {!authLoading && user ? (
            <>
              <a className="ph-userchip" href="#/account" title={`${user.email ?? ''} — Akoonkayga`}>
                <User size={15} /> {displayName}
              </a>
              <button className="ph-btn ghost sm" onClick={() => { void signOut(); }}>Ka bax</button>
            </>
          ) : (
            <>
              <a className="ph-btn ghost sm" href="#/signin">Log in</a>
              <a className="ph-btn blue sm" href="#/signup">Create Account</a>
            </>
          )}
        </div>
        <button className="ph-burger" aria-label={menuOpen ? 'Xir liiska' : 'Fur liiska'} aria-expanded={menuOpen} onClick={() => setMenuOpen(o => !o)}>
          {menuOpen ? <X size={20} /> : <Menu size={20} />}
        </button>
      </header>

      {/* hero */}
      <section className="ph-hero">
        <div className="ph-hero-copy">
          <p className="ph-pill rv">AF-SOOMAALI · {totals.stages} HEER · {libraryBooks.length} SHEEKO-BUUG</p>
          <h1 className="rv">Help Your Child Read Somali <em>with Confidence</em></h1>
          <p className="ph-hero-sub rv" lang="en">From learning their first Somali sounds to mastering reading, vocabulary, and grammar – give your child an interactive learning experience designed to make Somali easier and more enjoyable.</p>
          <p className="ph-lead rv" lang="so">Erayada ugu horreeya ilaa akhris, erayo iyo naxwe — casharro interactive ah oo Af-Soomaali ka dhigaya fudud oo farxad leh.</p>
          <div className="ph-actions rv">
            <a className="ph-btn blue lg" href="#/dugsi">Start Learning <ArrowRight size={18} /></a>
            <a className="ph-btn ghost lg" href="#cashar" onClick={jump('cashar')}>Explore Free Lessons <BookOpen size={18} /></a>
          </div>
          <p className="ph-trust rv">
            <Check size={16} aria-hidden="true" />
            Casharrada waxay kala duwan yihiin toddobo heer oo barasho ah — laga bilaabo bilow ilaa heer sare.{' '}
            <span lang="en">Lessons are structured for seven learning stages, from beginner to advanced.</span>
          </p>
        </div>
        <div className="ph-hero-art">
          <div className="ph-art-scene" aria-hidden="true">
            <img className="ph-art-main" src="/images/hero-reading-children.png" alt="" />
            {covers.map((b, i) => (
              <img key={b.id} className={`ph-art-cover c${i + 1}`} src={b.cover} alt="" />
            ))}
            <span className="ph-float-letter l1">b</span>
            <span className="ph-float-letter l2">dh</span>
            <span className="ph-float-letter l3">kh</span>
            <span className="ph-float-letter l4">aa</span>
            <span className="ph-sound-chip s1">a <small>/a/</small></span>
            <span className="ph-sound-chip s2">sh <small>/ʃ/</small></span>
            <span className="ph-sound-chip s3">oo <small>/oː/</small></span>
          </div>
          <div className="ph-hero-demo rv">
            <p className="ph-demo-label">Casharka toos ah — tap a tile to hear it <span lang="so">· riix</span></p>
            <BlendWord word="bisad" compact />
          </div>
        </div>
      </section>

      {/* interactive phonics */}
      <PhonicsDemo />

      {/* interactive grammar */}
      <GrammarDemo />

      {/* real lesson preview */}
      <LessonPreview />

      {/* try the lessons: four short sample lessons, open to everyone */}
      <section className="ph-section ph-try-section" id={TRY_SECTION_ID} aria-labelledby="ph-try-title">
        <p className="ph-eyebrow center rv">ISKU DAY CASHARRADA</p>
        <h2 className="rv" id="ph-try-title">Isku day casharrada</h2>
        <p className="ph-sub center rv" lang="en">Four short sample lessons — no account needed. Pick one and tap Start.</p>
        <ol className="ph-try-grid">
          {sampleCards.map((c, i) => (
            <li key={c.title} className={`ph-try rv t${i + 1}`}>
              <div className="ph-try-top">
                <span className="ph-try-num" aria-hidden="true">{i + 1}</span>
                <img className="ph-try-emoji" src={emojiSrc(c.emoji)} alt="" aria-hidden="true" />
              </div>
              <h3>{c.title}</h3>
              <p className="ph-try-goal">{c.goal}</p>
              <p className="ph-sub" lang="en">{c.blurbEn}</p>
              <p className="ph-try-focus" aria-label={c.focus.join(', ')}>
                {c.focus.map(f => <span key={f}>{f}</span>)}
              </p>
              <a className="ph-btn blue full ph-try-btn" href={samplePath(i + 1)} aria-label={`Bilow casharka ${i + 1}: ${c.title}`}>
                Bilow <ArrowRight size={18} aria-hidden="true" />
              </a>
              <p className="ph-try-meta">{c.minutes} daqiiqo</p>
            </li>
          ))}
        </ol>
      </section>

      {/* learning stages */}
      <section className="ph-section ph-stages-section white" id="heerarka">
        <p className="ph-eyebrow center rv">HEERARKA BARASHADA · LEARNING STAGES</p>
        <h2 className="rv">One Platform. Every Stage of the Reading Journey.</h2>
        <p className="ph-sub center rv">Seven real stages — from the first sounds to literature — each with its own level, modules and lessons.</p>
        <p className="ph-sub center rv" lang="so">Toddoba heer oo dhab ah — heer kasta heerkiisa, qaybihiisa iyo casharradiisa.</p>
        <div className="ph-stages-land rv" aria-hidden="true">
          <img src="/images/learning-landscape.png" alt="" loading="lazy" />
        </div>
        <ol className="ph-stage-grid">
          {stages.map(st => {
            const ready = st.modules.some(m => m.lessons.length > 0);
            const lessonCount = st.modules.reduce((n, m) => n + m.lessons.length, 0);
            return (
              <li key={st.id} className={`ph-stage-card rv ${ready ? '' : 'soon'}`}>
                <span className="ph-stage-emoji" aria-hidden="true"><Emoji symbol={st.emoji} size={30} /></span>
                <div className="ph-stage-body">
                  <div className="ph-stage-top">
                    <span className="ph-stage-num">{st.index}</span>
                    <span className="ph-stage-level">{st.levelSo} · <span lang="en">{st.levelEn}</span></span>
                  </div>
                  <h3>{st.titleSo}</h3>
                  <p className="ph-sub" lang="en">{st.titleEn}</p>
                  <p className="ph-stage-desc">{st.descriptionSo}</p>
                  <ul className="ph-stage-tags">
                    {st.modules.slice(0, 3).map(m => <li key={m.id}>{m.titleSo}</li>)}
                    {st.modules.length > 3 && <li>+{st.modules.length - 3}</li>}
                  </ul>
                  <p className="ph-stage-count">{lessonCount} cashar · {st.modules.length} qayb</p>
                  {ready
                    ? <a className="ph-link" href={`#/dugsi/${st.index}`}>Eeg heerka <ArrowRight size={15} /></a>
                    : <span className="ph-soon">Soo socda · Coming soon</span>}
                </div>
              </li>
            );
          })}
        </ol>
        <div className="center rv">
          <a className="ph-btn blue lg" href="#cashar" onClick={jump('cashar')}>Tusaale cashar — Try a sample lesson <ArrowRight size={18} /></a>
        </div>
      </section>

      {/* four skills */}
      <section className="ph-section" id="waxbarasho">
        <p className="ph-eyebrow center rv">WAX KA BARO AF-SOOMAALIGA</p>
        <h2 className="rv">Afar xirfad oo muhiim ah</h2>
        <p className="ph-sub center rv" lang="en">Four skills your child will build.</p>
        <div className="ph-skill-grid">
          {[
            { icon: Headphones, t: 'Dhagaysi — Listening', so: 'Faham Af-Soomaali hadlaya, maqal dhawaaqyada Af-Soomaaliga, oo aqoonsi erayo.', en: 'Understand spoken Somali, hear the sounds of Somali and recognise words.', href: `#/stage/${stages[0].id}`, cls: 'blue' },
            { icon: Mic, t: 'Hadal — Speaking', so: 'Ku celceli wadahadal, dhawaaqyo iyo Af-Soomaali maalinle ah.', en: 'Practise conversations, pronunciation and everyday Somali.', href: `#/stage/${SPEAKING_STAGE.id}`, cls: 'amber' },
            { icon: BookOpen, t: 'Akhris — Reading', so: 'Baro xarfaha, erayada, jumladdaha, buugaagta iyo sheekooyinka.', en: 'Learn to read Somali letters, words, sentences, books and stories.', href: `#/stage/${READING_STAGE.id}`, cls: 'terra' },
            { icon: PenLine, t: 'Qoris — Writing', so: 'Baro higgaadda, dhismaha jumladdaha iyo qoris madax-banaan.', en: 'Learn spelling, sentence construction and independent writing.', href: `#/stage/${WRITING_STAGE.id}`, cls: 'navy' },
          ].map(s => (
            <a key={s.t} className={`ph-skill rv ${s.cls}`} href={s.href}>
              <span className="ph-skill-icon"><s.icon size={22} /></span>
              <h3>{s.t}</h3>
              <p>{s.so}</p>
              <p className="ph-sub" lang="en">{s.en}</p>
              <span className="ph-link">Baro <ArrowRight size={15} /></span>
            </a>
          ))}
        </div>
      </section>

      {/* why parents choose */}
      <section className="ph-section ph-why-section">
        <p className="ph-eyebrow center light rv">MAXAA U DOORAN? · WHY PARENTS CHOOSE SOMALIREADING</p>
        <h2 className="light rv">Waa maxay SomaliReading?</h2>
        <div className="ph-why-grid">
          {[
            { icon: Feather, so: 'Barashada akhriska oo ku salaysan Af-Soomaali kaliya.', en: 'Somali-focused reading education.' },
            { icon: Headphones, so: 'Xaraf-saaris interactive — dhawaaq kasta wuu shaqaynayaa.', en: 'Interactive phonics you can tap and hear.' },
            { icon: Mic, so: 'Dhawaaqyo Af-Soomaali oo dhab ah oo la duubay — ma aha cod ka soo baxay mashiin.', en: 'Real recorded Somali pronunciation — never machine speech.' },
            { icon: Star, so: 'Baro xawaarahaaga — maalmo iyo habeenno.', en: 'Learn at your own pace.' },
            { icon: BookOpen, so: 'Jimicsiyo akhris oo interactive ah oo jawaab leh.', en: 'Interactive reading exercises with feedback.' },
            { icon: Layers, so: 'Naxwe aragti ah — erayada doorkooda arag.', en: 'Visual grammar instruction — see each word’s role.' },
            { icon: Map, so: 'Toddobo heer oo xakameysan, heer kasta casharro leh.', en: 'Structured learning stages with real lessons.' },
            { icon: Smartphone, so: 'Telefoon, tablet iyo kombuyuutar — meel kasta.', en: 'On phones, tablets and computers.' },
          ].map(w => (
            <div key={w.en} className="ph-why rv">
              <span className="ph-why-icon"><w.icon size={20} /></span>
              <div><p>{w.so}</p><p className="ph-sub light" lang="en">{w.en}</p></div>
            </div>
          ))}
        </div>
      </section>

      {/* book library */}
      <section className="ph-section ph-books-section" id="buugaag">
        <p className="ph-eyebrow center light rv">MAKTABADDA SHEEKOYINKA</p>
        <h2 className="light rv">Sheekooyin Qurux Badan. Akhris Farxad Leh.</h2>
        <p className="ph-sub center light rv">Ku baro Af-Soomaaliga sheekooyin xiiso leh, sawirro qurux badan iyo erayo cusub.</p>
        <BookCarousel />
        <div className="center rv">
          <a className="ph-btn amber lg" href="#/books">Eeg Dhammaan Buugaagta <ArrowRight size={18} /></a>
        </div>
      </section>

      {/* culture and literature */}
      <section className="ph-section" id="suugaan">
        <p className="ph-eyebrow center rv">DHAQAN IYO SUUGAAN</p>
        <h2 className="rv">Baro Suugaanta iyo Dhaqanka Soomaaliyeed</h2>
        <div className="ph-culture rv">
          <img src="/images/culture-elder-poet.png" alt="Oday Soomaaliyeed oo suugaan akhrinaya — halftone illustration" loading="lazy" />
          <div>
            <p className="ph-eyebrow">ABWAAN HADRAAWI</p>
            <h3>Maxamed Ibraahin Warsame Hadraawi (1943–2022)</h3>
            <p>Baro nolosha, suugaanta iyo dhaxalka mid ka mid ah abwaannada ugu caansan taariikhda suugaanta Soomaaliyeed.</p>
            <p className="ph-sub" lang="en">Discover the life, work and legacy of one of the most celebrated poets in Somali literary history.</p>
            <a className="ph-btn blue" href="#/xaraf?view=culture">Baadh Suugaanta Soomaaliyeed <ArrowRight size={16} /></a>
            <p className="ph-soon">Qorayaal, abwaanno iyo halyeeyo kale — soo socda · More writers and poets — coming soon</p>
          </div>
        </div>
      </section>

      {/* pricing */}
      <section className="ph-section ph-pricing-section" id="qiimaha">
        <p className="ph-eyebrow center rv">QIIMAHA · PRICING</p>
        <h2 className="rv">Give Your Child the Gift of Reading Somali</h2>
        <p className="ph-sub center rv">Start building a strong foundation in Somali reading today.</p>
        <p className="ph-sub center rv" lang="so">Bilow sal adag oo barashada akhriska Af-Soomaaliga maanta.</p>
        <div className="ph-plans">
          {PLANS.map(p => (
            <div key={p.id} className={`ph-plan rv ${p.id === 'full' ? 'featured' : ''}`}>
              <p className={`ph-badge ${p.id === 'full' ? 'green' : 'info'}`}>{p.badge}</p>
              <h3>{p.name}</h3>
              <p className="ph-plan-desc">{p.descriptionSo}</p>
              <p className="ph-price"><span className="ph-currency">{CURRENCY}</span>{formatPrice(p.price)}</p>
              <ul>
                {p.entitlementsSo.map(e => <li key={e}><Check size={16} /> {e}</li>)}
              </ul>
              <button className={`ph-btn ${p.id === 'full' ? 'amber' : 'blue'} lg full`} onClick={() => setIntent({ checkout: p })}>
                {p.cta} <ArrowRight size={17} />
              </button>
            </div>
          ))}
        </div>
        <p className="ph-price-note rv">
          Qiimaha waxaa lagu bixiyaa {CURRENCY}.{' '}
          {BILLING_PERIOD ? (
            <>Lacag-bixinta: <strong>{BILLING_PERIOD === 'monthly' ? 'bil kasta' : BILLING_PERIOD === 'annual' ? 'sannad kasta' : 'mar kasta'}</strong>.</>
          ) : (
            <><strong>Waqti lacag-bixinta weli lama go'aamin</strong> — waxa la tusi doonaa marka la go'aamiyo. <span lang="en">The billing period has not been decided; only the amounts above are final.</span></>
          )}
        </p>
        <div className="ph-pay-strip rv">
          <p className="ph-pay-title">Sida lacagta loo bixiyo · How subscription works</p>
          <ol>
            <li><strong>1 · Samee akoon</strong> — abuur akoonka SomaliReading.</li>
            <li><strong>2 · Dooro qorshaha</strong> — $5.99 ama $25 (USD).</li>
            <li><strong>3 · Codsiga gelitaanka</strong> — boggu codsi gelitaan ayaa gudbinaya; <em>halkan lacag lama bixin</em>.</li>
            <li><strong>4 · Hubi oo fur</strong> — lacag-bixinta la hubiyo, qof ayaa gelitaanka ogolaanaya.</li>
          </ol>
          <p className="ph-sub" lang="en">Create an account, choose a plan, an access request is filed from this site (no card payment happens here), and a person approves access once the payment has been checked.</p>
        </div>
      </section>

      {/* how it works */}
      <section className="ph-section ph-steps-section">
        <p className="ph-eyebrow center rv">SIDA LOO SHAQEEYO</p>
        <h2 className="rv">Saddex tallaabo oo fudud</h2>
        <div className="ph-steps">
          {[
            { icon: UserPlus, n: '1', t: 'Isdiiwaangeli', en: 'Create your SomaliReading account.', onClick: () => { window.location.hash = '#/signup'; } },
            { icon: CreditCard, n: '2', t: 'Dooro Qorshahaaga', en: 'Choose Website Access or Website Access + Lessons.', onClick: () => scrollToId('qiimaha') },
            { icon: BookOpen, n: '3', t: 'Bilow Barashada', en: 'Explore the books, lessons and learning activities available in your plan.', href: '#/dugsi' },
          ].map(s => (
            <div key={s.n} className="ph-step rv">
              <span className="ph-step-num"><s.icon size={22} /></span>
              <p className="ph-step-n">{s.n}</p>
              <h3>{s.t}</h3>
              <p className="ph-sub" lang="en">{s.en}</p>
              {'href' in s && s.href
                ? <a className="ph-link" href={s.href}>Bilow <ArrowRight size={15} /></a>
                : <button className="ph-link as-btn" onClick={s.onClick}>Bilow <ArrowRight size={15} /></button>}
            </div>
          ))}
        </div>
      </section>

      {/* parent confidence */}
      <section className="ph-section ph-conf-section" id="kalsooni">
        <div className="ph-conf-grid">
          <div className="ph-conf-copy">
            <p className="ph-eyebrow rv">HORUMAR AAMIN AH · PARENT CONFIDENCE</p>
            <h2 className="rv">Learning Somali Should Be Enjoyable.</h2>
            <p className="ph-sub rv">Every lesson moves your child forward — with real audio, instant feedback and a path they can see.</p>
            <ul className="ph-conf-list">
              {[
                ['Aqoonsiga xarfaha iyo dhawaaqyada', 'Recognise letters and sounds'],
                ['Isku-dhafka dhawaaqyada erayo', 'Blend sounds into words'],
                ['Akhrita jumlado fudud', 'Read simple sentences'],
                ['Kor u qaadhista erayada', 'Develop vocabulary'],
                ['Fahamka naxwaha', 'Understand grammar'],
                ['Horumar casharro xakameysan', 'Progress through structured lessons'],
              ].map(([so, en]) => (
                <li key={en} className="rv"><Check size={16} aria-hidden="true" /> <span>{so}</span> <small lang="en">{en}</small></li>
              ))}
            </ul>
          </div>
          <div className="ph-conf-demo rv">
            <p className="ph-demo-label">Toos u riix — live from the app <span lang="so">· dhagayso</span></p>
            <BlendWord word="qalin" />
            <p className="ph-sub center">“qalin” = pen · waxaan ku baranaynaa dhawaaqyada erayga kasta.</p>
          </div>
        </div>
      </section>

      {/* FAQ */}
      <section className="ph-section" id="su-aalo">
        <p className="ph-eyebrow center rv">SU'AALAHA BADAN</p>
        <h2 className="rv">Su'aalaha laga jawaabayo</h2>
        <FAQ />
      </section>

      {/* final CTA */}
      <section className="ph-final rv">
        <h2>Safarkaaga Af-Soomaaliga Maanta Bilow!</h2>
        <p>Baro ereyo cusub, ku hadal kalsooni, akhri sheekooyin, kuna faan afkaaga hooyo.</p>
        <div className="ph-actions center">
          <a className="ph-btn amber lg" href="#/dugsi">Bilow Hadda <ArrowRight size={18} /></a>
          <button className="ph-btn ghost lg on-blue" onClick={() => scrollToId('qiimaha')}>Eeg Qorshayaasha</button>
        </div>
      </section>

      {/* footer */}
      <footer className="ph-footer dark">
        <div className="ph-foot-grid">
          <div>
            <a className="ph-brand" href="#/">
              <span className="ph-logo"><GraduationCap size={22} /></span>
              <span>SomaliReading<small>BARO AF-SOOMAALI</small></span>
            </a>
            <p className="ph-foot-desc">Madal waxbarasho oo carruurta iyo qoysaska ku bartaan Af-Soomaaliga: akhris, hadal, dhagaysi, qoris iyo suugaan.</p>
          </div>
          <div>
            <h4>Waxbarashada</h4>
            <a href="#/dugsi">Learn Somali</a>
            <a href={`#/stage/${SPEAKING_STAGE.id}`}>Speaking</a>
            <a href="#/xaraf">Phonics</a>
          </div>
          <div>
            <h4>Buugaagta</h4>
            <a href="#/books">Reading Books</a>
            <a href="#/xaraf?view=culture">Somali Literature</a>
            <a href="#/" onClick={e => { e.preventDefault(); scrollToId('qiimaha'); }}>Pricing</a>
          </div>
          <div>
            <h4>Macluumaad</h4>
            <a href="#/help">Help</a>
            <a href="#/privacy">Privacy Policy</a>
            <a href="#/terms">Terms &amp; Conditions</a>
          </div>
        </div>
        <p className="ph-copy">© 2026 SomaliReading · Baro Af-Soomaali, Akhri, Hadal oo Faham</p>
        <p className="ph-note light">Wax kasta waa dib-u-eegis macallin Soomaali ah u baahan.</p>
      </footer>

      {intent && <IntentDialog intent={intent} onClose={() => setIntent(null)} />}
    </div>
  );
}

/* ── book carousel (coverflow) ──────────────────────────────────────── */

function BookCarousel() {
  const n = libraryBooks.length;
  const [index, setIndex] = useState(0);
  const drag = useRef<number | null>(null);
  const go = (d: number) => setIndex(i => (i + d + n) % n);
  const focus = libraryBooks[index];
  return (
    <div
      className="ph-carousel rv"
      role="group"
      aria-roledescription="carousel"
      aria-label="Sheekooyinka maktabadda"
      tabIndex={0}
      onKeyDown={e => {
        if (e.key === 'ArrowLeft') { e.preventDefault(); go(-1); }
        if (e.key === 'ArrowRight') { e.preventDefault(); go(1); }
      }}
    >
      <button className="ph-car-arrow left" aria-label="Buuggii hore" onClick={() => go(-1)}><ChevronLeft size={22} /></button>
      <div
        className="ph-car-stage"
        onPointerDown={e => { drag.current = e.clientX; }}
        onPointerUp={e => {
          if (drag.current === null) return;
          const dx = e.clientX - drag.current;
          drag.current = null;
          if (dx > 45) go(-1);
          else if (dx < -45) go(1);
        }}
      >
        {libraryBooks.map((b, i) => {
          let d = i - index;
          if (d > n / 2) d -= n;
          if (d < -n / 2) d += n;
          const far = Math.abs(d) > 2;
          const slot = Math.max(-2, Math.min(2, d));
          return (
            <button
              key={b.id}
              className={`ph-car-item ph-pos${slot < 0 ? 'n' : ''}${Math.abs(slot)}${far ? ' far' : ''}`}
              aria-hidden={d !== 0}
              tabIndex={d === 0 ? 0 : -1}
              aria-label={`Fokus ${b.titleSo}`}
              onClick={() => setIndex(i)}
            >
              <img src={b.cover} alt="" decoding="async" />
              <span>{b.titleSo}</span>
            </button>
          );
        })}
      </div>
      <button className="ph-car-arrow right" aria-label="Buugga xiga" onClick={() => go(1)}><ChevronRight size={22} /></button>
      <div className="ph-car-detail" aria-live="polite">
        <p className="ph-car-count">{index + 1} / {n}</p>
        <h3>{focus.titleSo}</h3>
        <p className="ph-book-level">{focus.levelLabelSo}</p>
        <p className="ph-book-desc">{focus.descriptionSo}</p>
        <p className="ph-book-meta">{focus.pages.length} bog oo sheeko ah</p>
        <a className="ph-link" href={`#/book/${focus.id}`}>Akhri buugga <ArrowRight size={15} /></a>
      </div>
    </div>
  );
}

/* ── FAQ accordion ───────────────────────────────────────────────────── */

const FAQ_ITEMS: [string, string, string][] = [
  ['Waa maxay SomaliReading?', 'SomaliReading waa madal waxbarasho oo Af-Soomaali ah — casharro, sheeko-buugyo, jimicsiyo iyo suugaan.', 'A Somali learning platform with lessons, storybooks, exercises and literature.'],
  ['Yaa isticmaali kara SomaliReading?', 'Carruurta, waalidiinta, macallimiinta iyo qof kasta oo doonaya inuu barto Af-Soomaaliga.', 'Children, parents, teachers and anyone learning Somali.'],
  ['Sideen ku bilaabi karaa barashada Af-Soomaaliga?', 'Riix "Bilow Waxbarashada" oo gal dugsi — waxbarashadu waa furan tahay, waadna ku bilaabi kartaa casharka koowaad.', 'Press "Bilow Waxbarashada" to enter the school and start the first lesson.'],
  ['Waa maxay farqiga u dhexeeya labada qorshe?', 'Website Access ($5.99) waa madasha iyo buugaagta. Website Access + Lessons ($25) waxa ku jira casharrada waxbarasho oo dhan iyo casharrada tooska ah (live lessons).', 'Website Access ($5.99) is the platform and books; + Lessons ($25) adds all learning lessons and live lessons.'],
  ['Sideen ku bixin karaa lacagta?', 'Nidaamka lacag-bixinta weli lama dhammaystirin — bixinta si ammaan ah ayaa loo furi doonaa marka la xidho. Qiimaha waa USD ($5.99 / $25).', 'Payments are not open yet. When the payment system launches it will be verified securely. Prices are USD ($5.99 / $25).'],
  ['Ma ku isticmaali karaa telefoonka?', 'Haa — boggu wuxuu ku shaqeeyaa telefoon, tablet iyo kombuyuutar.', 'Yes — the site works on phone, tablet and computer.'],
  ['Sidee ayuu horumarkaygu u kaydsan yahay?', 'Horumarkaagu wuxuu ku kaydsan yahay biraawsarkaaga — casharrada aad qabato way kaydsan yihiin.', 'Your progress is stored in your browser and survives coming back.'],
  ['Sidee ayaan u heli karaa caawimo?', 'Eeg qaybta Su’aalaha Badan iyo bogga Caawimada (#/help) — taageero toos ah waa la diyaarinayaa.', 'See the FAQ and the Help page — direct support channels are being set up.'],
];

function FAQ() {
  const [open, setOpen] = useState<number | null>(0);
  return (
    <div className="ph-faq">
      {FAQ_ITEMS.map(([q, so, en], i) => (
        <div key={q} className={`ph-faq-item rv ${open === i ? 'open' : ''}`}>
          <button aria-expanded={open === i} onClick={() => setOpen(open === i ? null : i)}>
            {q} <ChevronDown size={18} />
          </button>
          <div className="ph-faq-body">
            <p>{so}</p>
            <p className="ph-sub" lang="en">{en}</p>
          </div>
        </div>
      ))}
    </div>
  );
}

/* ── plan request dialog — files a real access request, never a payment ─ */

function IntentDialog({ intent, onClose }: { intent: Intent; onClose: () => void }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);
  const { user, signOut } = useAuth();
  const { request, requesting } = useAccessStatus();
  const [requestDone, setRequestDone] = useState(false);
  const [requestError, setRequestError] = useState<string | null>(null);
  const checkout = intent.checkout;
  const planId = PLAN_ACCESS_IDS[checkout.id];

  const fileRequest = async () => {
    setRequestError(null);
    const result = await request({ planId });
    if (result.ok) {
      setRequestDone(true);
      window.location.hash = '#/account';
    } else {
      setRequestError(result.message ?? 'Unknown error');
    }
  };

  return (
    <div className="ph-modal-backdrop" onClick={onClose}>
      <div className="ph-modal" role="dialog" aria-modal="true" aria-label={checkout.cta} onClick={e => e.stopPropagation()}>
        <button className="ph-modal-x" aria-label="Xir" onClick={onClose}><X size={18} /></button>
        {checkout ? (
          <>
            <h3>{checkout.cta}</h3>
            <p className="ph-price"><span className="ph-currency">{CURRENCY}</span>{formatPrice(checkout.price)}</p>
            <p className="ph-plan-desc">{checkout.descriptionSo}</p>
            {requestDone ? (
              <p className="ph-modal-note" role="status">
                <strong>Codsiga gelitaanka waa la soo gudbiyay.</strong> Akoonkayga bogga
                ku eeg xaaladda — marka lacag-bixinta la hubiyo, qof ayaa gelitaanka ogolaanaya.
              </p>
            ) : (
              <>
                <p className="ph-modal-note">
                  <strong>Halkan lacag lama bixin — codsi gelitaan ayaa la soo gudbinayaa.</strong>
                  {' '}Marka lacag-bixinta la hubiyo, qof ayaa ogolaanaya gelitaanka. Boggani ma
                  bixiyo card, mana sheeganno in lacag la bixiyay.
                </p>
                <p className="ph-sub" lang="en">
                  No card payment happens here. This files an access request for the{' '}
                  {checkout.name} plan; a person approves access after the payment has been checked.
                </p>
                {requestError && <p className="ph-modal-note" role="alert">Codsigu ma guulaysan: {requestError}</p>}
              </>
            )}
            <div className="ph-actions">
              {user ? (
                requestDone
                  ? <a className="ph-btn blue" href="#/account">Akoonkayga</a>
                  : <button className="ph-btn blue" onClick={() => { void fileRequest(); }} disabled={requesting}>
                      {requesting ? 'Sug…' : 'Soo gudbi codsiga · Request access'}
                    </button>
              ) : (
                <a className="ph-btn blue" href={`#/signup?plan=${planId}`} onClick={onClose}>
                  Samee akoon · Create account
                </a>
              )}
              <button className="ph-btn ghost" onClick={onClose}>Xir · Close</button>
            </div>
          </>
        ) : (
          <>
            <h3>Abuur akoon · Create Account</h3>
            <p className="ph-modal-note">
              Akoon waa la wadaagaa JollyPhonetic — haddii akoon hore baad haysataan, isla imeelka
              iyo fure sirta baa adeegsan karta.
            </p>
            <p className="ph-sub" lang="en">
              Accounts are shared with JollyPhonetic (one identity per person). Sign in with the
              same email and password and request access for this site.
            </p>
            <div className="ph-actions">
              <a className="ph-btn blue" href="#/signup" onClick={onClose}>Samee akoon</a>
              <a className="ph-btn ghost" href="#/signin" onClick={onClose}>Soo gal · Sign in</a>
            </div>
          </>
        )}
        {user && (
          <p className="ph-modal-signout">
            <span>{user.email}</span>
            <button className="ph-link as-btn" onClick={() => { void signOut(); onClose(); }}>Ka bax · Sign out</button>
          </p>
        )}
      </div>
    </div>
  );
}

export default ParentsHome;
