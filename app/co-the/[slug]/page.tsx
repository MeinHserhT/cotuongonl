import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { SeoPageShell } from '@/components/SeoPageShell';
import { InteractiveTrainerBoard } from '@/components/InteractiveTrainerBoard';
import {
  XIANGQI_PUZZLES,
  getPuzzleBySlug,
  fenToBoard,
  type PuzzleDifficulty,
} from '@/lib/xiangqi-puzzles';
import {
  OG_IMAGE_PATH,
  OG_IMAGE_URL,
  SITE_NAME,
  SITE_URL,
  truncateMetaDescription,
} from '@/lib/site-config';

export const dynamicParams = false;

const DIFFICULTY_LABELS: Record<PuzzleDifficulty, string> = {
  easy: 'Dễ',
  medium: 'Trung bình',
  hard: 'Khó',
};

export function generateStaticParams(): Array<{ slug: string }> {
  return XIANGQI_PUZZLES.map((p) => ({ slug: p.slug }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const puzzle = getPuzzleBySlug(slug);
  if (!puzzle) {
    return { title: 'Không tìm thấy thế cờ' };
  }

  const difficultyLabel = DIFFICULTY_LABELS[puzzle.difficulty];
  const title = `${puzzle.title} - Cờ Thế ${puzzle.movesToMate} Nước`;
  const description = truncateMetaDescription(
    `Giải thế cờ tướng ${puzzle.title} (${puzzle.category}, độ khó ${difficultyLabel}, ${puzzle.movesToMate} nước chiếu bí). ${puzzle.hintText}`,
    158
  );

  return {
    title,
    description,
    alternates: {
      canonical: `/co-the/${slug}`,
    },
    openGraph: {
      title,
      description,
      url: `${SITE_URL}/co-the/${slug}`,
      siteName: SITE_NAME,
      locale: 'vi_VN',
      type: 'article',
      images: [{ url: OG_IMAGE_PATH, width: 1200, height: 630, alt: title }],
    },
    twitter: {
      card: 'summary_large_image',
      title,
      description,
      images: [OG_IMAGE_PATH],
    },
  };
}

export default async function CoTheDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const puzzle = getPuzzleBySlug(slug);
  if (!puzzle) {
    notFound();
  }

  const difficultyLabel = DIFFICULTY_LABELS[puzzle.difficulty];
  const sideLabel = puzzle.sideToMove === 'r' ? 'Đỏ đi trước' : 'Đen đi trước';
  const currentIndex = XIANGQI_PUZZLES.findIndex((p) => p.slug === puzzle.slug);
  const nextPuzzle =
    XIANGQI_PUZZLES.length > 1
      ? XIANGQI_PUZZLES[(currentIndex + 1) % XIANGQI_PUZZLES.length]
      : undefined;

  const sameGroup = XIANGQI_PUZZLES.filter(
    (p) =>
      p.slug !== puzzle.slug &&
      (p.difficulty === puzzle.difficulty || p.category === puzzle.category)
  );
  const relatedPuzzles = (
    sameGroup.length >= 4
      ? sameGroup
      : [
          ...sameGroup,
          ...XIANGQI_PUZZLES.filter(
            (p) => p.slug !== puzzle.slug && !sameGroup.some((s) => s.slug === p.slug)
          ),
        ]
  ).slice(0, 4);

  const jsonLd = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'Trang chủ', item: SITE_URL },
          {
            '@type': 'ListItem',
            position: 2,
            name: 'Cờ Thế',
            item: `${SITE_URL}/co-the`,
          },
          {
            '@type': 'ListItem',
            position: 3,
            name: puzzle.title,
            item: `${SITE_URL}/co-the/${puzzle.slug}`,
          },
        ],
      },
      {
        '@type': 'LearningResource',
        name: `${puzzle.title} - Cờ Thế ${puzzle.movesToMate} Nước Chiếu Bí`,
        description: puzzle.explanation,
        url: `${SITE_URL}/co-the/${puzzle.slug}`,
        image: OG_IMAGE_URL,
        inLanguage: 'vi-VN',
        educationalLevel: difficultyLabel,
        learningResourceType: 'Interactive Puzzle',
        about: puzzle.category,
        provider: { '@id': `${SITE_URL}/#organization` },
      },
    ],
  };

  return (
    <SeoPageShell
      breadcrumbs={[
        { label: 'Trang chủ', href: '/' },
        { label: 'Cờ Thế', href: '/co-the' },
        { label: puzzle.title },
      ]}
      playHref="/"
      playLabel="Vào bàn cờ"
    >
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, '\\u003c') }}
      />

      <article className="space-y-10">
        <header className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h1 className="font-heading font-bold text-[length:var(--text-step-display)] tracking-[-0.025em] leading-[1.18] text-[var(--text-primary)] max-w-3xl">
              {puzzle.title}
            </h1>
            <Link
              href="/co-the"
              className="min-h-[44px] inline-flex items-center text-[length:var(--text-step-sm)] font-semibold text-[var(--text-accent)] underline underline-offset-4 hover:text-[var(--accent-hover)] transition-[color] duration-[var(--dur-fast)] ease-[var(--ease-out-smooth)] ui-ease shrink-0"
            >
              ← Danh sách Cờ Thế
            </Link>
          </div>

          <div className="flex flex-wrap items-baseline gap-x-5 gap-y-1 text-[length:var(--text-step-sm)] text-[var(--text-muted)]">
            <span className="font-semibold text-[var(--text-accent)]">{puzzle.category}</span>
            <span>
              Độ khó:{' '}
              <strong className="font-semibold text-[var(--text-primary)]">
                {difficultyLabel}
              </strong>
            </span>
            <span>
              Mục tiêu:{' '}
              <strong className="font-semibold text-[var(--text-primary)] tabular-nums">
                {puzzle.movesToMate} nước chiếu bí
              </strong>
            </span>
            <span>{sideLabel}</span>
          </div>
        </header>

        <section aria-label="Bàn cờ giải thế">
          <InteractiveTrainerBoard
            mode="puzzle"
            itemId={puzzle.id}
            title={`Giải thế cờ (${puzzle.movesToMate} nước chiếu bí)`}
            subtitle={`${puzzle.category} · ${difficultyLabel} · ${sideLabel}`}
            initialBoard={fenToBoard(puzzle.fen)}
            playerSide={puzzle.sideToMove}
            solution={puzzle.solution}
            hintText={puzzle.hintText}
            explanation={puzzle.explanation}
            nextHref={nextPuzzle ? `/co-the/${nextPuzzle.slug}` : undefined}
            nextLabel={nextPuzzle ? `Thế tiếp theo: ${nextPuzzle.title}` : undefined}
          />
        </section>

        {relatedPuzzles.length > 0 && (
          <section aria-labelledby="related-puzzles-heading" className="space-y-4 pt-2">
            <div className="flex flex-wrap items-baseline justify-between gap-3">
              <h2
                id="related-puzzles-heading"
                className="font-heading font-bold text-[length:var(--text-step-heading)] tracking-[-0.015em] text-[var(--text-primary)]"
              >
                Các thế cờ liên quan
              </h2>
              <div className="flex flex-wrap items-center gap-x-5 gap-y-1">
                <Link
                  href="/khai-cuoc"
                  className="min-h-[44px] inline-flex items-center text-[length:var(--text-step-sm)] font-semibold text-[var(--text-accent)] underline underline-offset-4 hover:text-[var(--accent-hover)] transition-[color] duration-[var(--dur-fast)] ease-[var(--ease-out-smooth)] ui-ease"
                >
                  Học 12 khai cuộc
                </Link>
                <Link
                  href="/luat-choi"
                  className="min-h-[44px] inline-flex items-center text-[length:var(--text-step-sm)] font-semibold text-[var(--text-accent)] underline underline-offset-4 hover:text-[var(--accent-hover)] transition-[color] duration-[var(--dur-fast)] ease-[var(--ease-out-smooth)] ui-ease"
                >
                  Ôn luật Cờ Tướng
                </Link>
                <Link
                  href="/co-the"
                  className="min-h-[44px] inline-flex items-center text-[length:var(--text-step-sm)] font-semibold text-[var(--text-accent)] underline underline-offset-4 hover:text-[var(--accent-hover)] transition-[color] duration-[var(--dur-fast)] ease-[var(--ease-out-smooth)] ui-ease"
                >
                  Xem tất cả {XIANGQI_PUZZLES.length} thế cờ
                </Link>
              </div>
            </div>

            <ul className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {relatedPuzzles.map((rel) => (
                <li key={rel.slug}>
                  <Link
                    href={`/co-the/${rel.slug}`}
                    className="group block h-full rounded-[var(--radius-md)] border border-[var(--border-default)] bg-[var(--bg-surface)] hover:border-[var(--accent)] p-4 space-y-1.5 transition-[border-color,background-color] duration-[var(--dur-fast)] ease-[var(--ease-out-smooth)] ui-ease"
                  >
                    <div className="flex items-baseline justify-between gap-2">
                      <h3 className="font-heading font-bold text-[length:var(--text-step-body)] text-[var(--text-primary)] group-hover:text-[var(--text-accent)] transition-[color] duration-[var(--dur-fast)] ease-[var(--ease-out-smooth)] ui-ease">
                        {rel.title}
                      </h3>
                      <span className="text-[length:var(--text-step-sm)] font-semibold text-[var(--text-accent)] shrink-0 tabular-nums">
                        {rel.movesToMate} nước
                      </span>
                    </div>
                    <p className="text-[length:var(--text-step-sm)] text-[var(--text-muted)]">
                      {rel.category} · {DIFFICULTY_LABELS[rel.difficulty]}
                    </p>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        )}
      </article>
    </SeoPageShell>
  );
}
