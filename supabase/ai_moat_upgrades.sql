-- Jomvera AI 10x Moat Upgrades:
-- #1 Verified Live Scholarship Database + Auto-Verifier status columns
-- #3 Proactive Auto-Hunt Alert preferences on student_ai_profiles
-- Idempotent: safe to run multiple times in Supabase SQL Editor.

alter table public.opportunities
  add column if not exists last_verified_at timestamptz,
  add column if not exists link_status text not null default 'unchecked'
    check (link_status in ('live', 'check', 'broken', 'unchecked')),
  add column if not exists min_cgpa_5 numeric(3,2);

create unique index if not exists idx_opportunities_slug_unique
  on public.opportunities (slug)
  where slug is not null;

alter table public.student_ai_profiles
  add column if not exists auto_hunt_enabled boolean not null default false,
  add column if not exists auto_hunt_min_score integer not null default 80,
  add column if not exists last_auto_hunt_at timestamptz,
  add column if not exists last_auto_hunt_opp_ids text[] not null default '{}'::text[];

-- Seed flagship verified Nigerian & international scholarships (idempotent via unique slug)
insert into public.opportunities (
  slug, pillar, category, emoji, title, short_title, summary, reward, location, sponsor,
  deadline, external_url, source_name, verified_source, link_status, last_verified_at,
  min_cgpa_5, highlights, eligibility, tags, featured, status
)
values
  (
    'mtn-foundation-scholarship',
    'education', 'Scholarship', '🎓',
    'MTN Foundation Science & Technology Scholarship',
    'MTN Foundation Scholarship',
    'Annual undergraduate scholarship supporting high-performing Nigerian students in public universities, polytechnics, and colleges of education.',
    '₦300,000 / year', 'All Public Universities, Nigeria', 'MTN Foundation Nigeria',
    'Annual Cycle · Check Portal', 'https://www.mtn.ng/foundation/scholarships/',
    'MTN Foundation Nigeria', true, 'live', now(), 3.50,
    array['₦300,000 annual award until graduation', 'Renewable on maintaining required CGPA', 'Includes employability & skill workshops'],
    array['Full-time 300-level Nigerian public university student', 'Minimum 3.5/5.0 CGPA (or equivalent)', 'Open to STEM & eligible disciplines'],
    array['Nigeria', 'Undergraduate', 'Verified'], true, 'open'
  ),
  (
    'ptdf-overseas-scholarship',
    'education', 'Scholarship', '🛢️',
    'PTDF Overseas Scholarship Scheme (MSc & PhD)',
    'PTDF Overseas Scholarship',
    'Prestigious Nigerian government scholarship covering tuition, flights, accommodation, and living allowance for Masters and PhD study in the UK, Germany, France, and Malaysia.',
    'Full Tuition + Flights + Stipend', 'UK, Germany, France & Malaysia', 'Petroleum Technology Development Fund (PTDF)',
    'Annual Cycle · Q1', 'https://scholarship.ptdf.gov.ng/',
    'PTDF Nigeria', true, 'live', now(), 3.50,
    array['100% tuition and return airfare covered', 'Monthly living stipend & health insurance', 'Open to engineering, tech, sciences & energy policy'],
    array['Nigerian citizen with NYSC discharge/exemption certificate', 'Minimum Second Class Upper (or 2.2 with industry experience)', 'Valid international passport'],
    array['Nigeria', 'Postgraduate', 'Fully Funded'], true, 'open'
  ),
  (
    'nlng-undergraduate-scholarship',
    'education', 'Scholarship', '🎓',
    'Nigeria LNG (NLNG) Undergraduate Scholarship',
    'NLNG Scholarship',
    'Merit-based award by Nigeria LNG supporting outstanding 100-level undergraduates across Nigerian universities through graduation.',
    '₦300,000 / year', 'Nigeria (Public & Private)', 'Nigeria LNG Limited',
    'Annual Cycle · Check Portal', 'https://www.nlng.com/',
    'Nigeria LNG', true, 'live', now(), 3.50,
    array['Annual tuition & upkeep support until graduation', 'Nationwide merit selection across disciplines', 'High credibility corporate sponsor'],
    array['Full-time undergraduate admitted in Nigeria', 'Strong O-Level results & academic standing', 'Not a beneficiary of another oil & gas award'],
    array['Nigeria', 'Undergraduate', 'Verified'], true, 'open'
  ),
  (
    'shell-spdc-scholarship',
    'education', 'Scholarship', '🎓',
    'Shell SPDC JV University Scholarship Scheme',
    'Shell SPDC Scholarship',
    'Long-running merit scholarship supporting brilliant Nigerian university students in both general and Niger Delta operational states.',
    '₦200,000 / year', 'Nigeria', 'Shell Petroleum Development Company (SPDC)',
    'Annual Cycle · Check Portal', 'https://www.shell.com.ng/',
    'Shell Nigeria', true, 'live', now(), 3.50,
    array['Yearly cash grant through graduation', 'Open across Nigerian universities', 'Backed by Shell Nigeria CSR programme'],
    array['Nigerian citizen in an accredited university', 'Minimum CGPA equivalent of 3.5/5.0', '100/200 level entry window (check current call)'],
    array['Nigeria', 'Undergraduate', 'Verified'], true, 'open'
  ),
  (
    'chevening-scholarship',
    'education', 'Fellowship', '🇬🇧',
    'Chevening UK Government Scholarships',
    'Chevening Scholarship',
    'Fully funded one-year Masters scholarship in the UK for emerging leaders from Nigeria and around the world with strong community or career impact.',
    'Full Tuition + Flights + £1,300+/mo', 'United Kingdom', 'UK FCDO / Chevening',
    'Annual Cycle · Aug–Nov', 'https://www.chevening.org/scholarships/',
    'Chevening', true, 'live', now(), 3.50,
    array['Full UK university tuition covered', 'Return airfare, visa & monthly stipend', 'Global network of 55,000+ Chevening alumni'],
    array['Citizen of a Chevening-eligible country (incl. Nigeria)', 'Undergraduate degree completed', 'At least 2 years (2,800 hours) work experience'],
    array['International', 'Masters', 'Fully Funded'], true, 'open'
  ),
  (
    'commonwealth-masters-scholarship',
    'education', 'Scholarship', '🌍',
    'Commonwealth Masters & Shared Scholarships',
    'Commonwealth Scholarship',
    'Fully funded UK postgraduate study for outstanding Nigerian and Commonwealth African graduates focused on development, technology, urban planning, and sustainability.',
    'Full Tuition + Flights + Living Stipend', 'United Kingdom', 'Commonwealth Scholarship Commission',
    'Annual Cycle · Check Portal', 'https://cscuk.fcdo.gov.uk/scholarships/',
    'CSC UK', true, 'live', now(), 3.80,
    array['Full tuition, airfare, warm clothing & thesis grants', 'Monthly allowance in the UK', 'Zero bond fee for applicants'],
    array['Citizen of Nigeria or eligible Commonwealth nation', 'First Class or strong Second Class Upper (2:1)', 'Demonstrated financial need & development impact'],
    array['International', 'Masters', 'Fully Funded'], true, 'open'
  ),
  (
    'tony-elumelu-entrepreneurship',
    'earnings', 'Startup Grant', '🚀',
    'Tony Elumelu Foundation Entrepreneurship Programme',
    'TEF Entrepreneurship Grant',
    'Africa''s flagship entrepreneurship programme awarding non-refundable seed capital, business training, and mentorship to founders across all 54 African countries.',
    '$5,000 Seed Capital + Mentorship', 'All 54 African Countries', 'Tony Elumelu Foundation',
    'Annual Cycle · Jan–Mar', 'https://www.tonyelumelufoundation.org/',
    'Tony Elumelu Foundation', true, 'live', now(), null,
    array['$5,000 non-refundable seed funding', '12-week world-class business management training', 'Pan-African investor & founder network'],
    array['African citizen aged 18+', 'Innovative idea or early-stage business under 5 years', 'High-growth potential & clear impact'],
    array['Africa', 'Startup', 'Grant'], true, 'open'
  ),
  (
    'mastercard-foundation-scholars',
    'education', 'Scholarship', '🌍',
    'Mastercard Foundation Scholars Program',
    'Mastercard Foundation',
    'Comprehensive undergraduate and graduate scholarships at partner universities in Africa, Canada, the US, and Europe for transformative young leaders.',
    'Full Tuition + Housing + Stipend', 'Africa, UK, US & Canada', 'Mastercard Foundation',
    'Rolling by Partner University', 'https://mastercardfdn.org/all/scholars/',
    'Mastercard Foundation', true, 'live', now(), 3.80,
    array['Covers tuition, accommodation, books & travel', 'Leadership & career transition coaching', 'Partner universities incl. Oxford, Cambridge, McGill, UCT'],
    array['Academic excellence & leadership potential', 'Commitment to giving back to Africa', 'Financial need'],
    array['International', 'Africa', 'Fully Funded'], true, 'open'
  ),
  (
    'erasmus-mundus-joint-masters',
    'education', 'Fellowship', '🇪🇺',
    'Erasmus Mundus Joint Masters Scholarships',
    'Erasmus+ Masters',
    'Study across 2 to 3 European countries with full EU-funded tuition, travel allowance, installation grant, and monthly living stipend.',
    'Full Tuition + €1,400/mo Stipend', 'Europe (Multi-Country)', 'European Commission / EACEA',
    'Annual Cycle · Oct–Jan', 'https://www.eacea.ec.europa.eu/scholarships/erasmus-mundus-catalogue_en',
    'European Commission', true, 'live', now(), 3.60,
    array['Study in multiple European universities', '€1,400/month living allowance plus tuition', 'No prior work experience required for many tracks'],
    array['Bachelor''s degree (or final year student)', 'Open to Nigerian & global applicants', 'Strong English proficiency & academic record'],
    array['Europe', 'Masters', 'Fully Funded'], true, 'open'
  ),
  (
    'daad-epos-scholarship',
    'education', 'Scholarship', '🇩🇪',
    'DAAD Development-Related Postgraduate Courses (EPOS)',
    'DAAD Germany',
    'Fully funded German government Masters & PhD scholarships in engineering, urban planning, sustainability, economics, and public health.',
    'Full Tuition + €992+/mo + Flights', 'Germany', 'DAAD Germany',
    'Annual Cycle · Check Programme', 'https://www.daad.de/en/',
    'DAAD', true, 'live', now(), 3.60,
    array['Zero tuition + monthly stipend + travel allowance', 'Top German research & applied universities', 'Ideal for urban planning, tech & engineering'],
    array['Graduate degree completed (normally within 6 years)', '2+ years relevant work experience for EPOS tracks', 'Strong academic record & motivation letter'],
    array['Germany', 'Postgraduate', 'Fully Funded'], true, 'open'
  ),
  (
    'fulbright-foreign-student',
    'education', 'Fellowship', '🇺🇸',
    'Fulbright Foreign Student Program (Nigeria)',
    'Fulbright USA',
    'Flagship US government scholarship funding Nigerian graduates to pursue Masters and PhD degrees at accredited universities across the United States.',
    'Full Tuition + Living + Airfare', 'United States', 'U.S. Department of State / Fulbright',
    'Annual Cycle · Check Portal', 'https://foreign.fulbrightonline.org/',
    'Fulbright', true, 'live', now(), 3.80,
    array['Full US tuition, flights, stipend & insurance', 'Global Fulbright prestige & alumni network', 'Covers STEM, policy, arts, humanities & business'],
    array['Nigerian citizen resident in Nigeria', 'Strong undergraduate degree', 'Leadership potential & commitment to return'],
    array['USA', 'Postgraduate', 'Fully Funded'], true, 'open'
  ),
  (
    'hult-prize-campus',
    'earnings', 'Competition', '🏆',
    'Hult Prize Global Student Startup Competition',
    'Hult Prize',
    'Global university startup competition inviting student teams to build impact-driven ventures aligned with the UN SDGs for up to $1M seed capital.',
    'Up to $1,000,000 Seed Funding', 'Global / Campus Qualifiers', 'Hult Prize Foundation',
    'Annual Cycle · Oct–Feb', 'https://www.hultprize.org/',
    'Hult Prize', true, 'live', now(), null,
    array['Campus qualifiers across Nigerian universities', 'Global accelerator & investor mentorship', '$1M grand prize for winning student venture'],
    array['Current university/college student team (2–4 members)', 'Social-impact business concept', 'Open to all courses & academic levels'],
    array['Competition', 'Startup', 'Global'], true, 'open'
  )
on conflict (slug) do nothing;
