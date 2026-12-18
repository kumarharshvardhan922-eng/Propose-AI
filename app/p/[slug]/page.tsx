import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import PublicProposalViewer from '@/components/PublicProposalViewer';
import { getSession } from '@/lib/auth/session';
import {
  findPublishedProposalBySlug,
  hasValidPinAccess,
  stripPrivateProposalFields,
} from '@/lib/proposals/public-repo';

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const found = await findPublishedProposalBySlug(slug);

  if (!found) {
    return {
      title: 'Proposal Not Found',
      robots: { index: false, follow: false },
    };
  }

  const contractorName = found.record.generatedJSON?.contractorName || 'ProposeAI';
  const title = `${found.record.proposalTitle} — ${contractorName}`;
  const description = `Interactive client proposal prepared by ${contractorName} for ${found.record.clientName}.`;

  return {
    title,
    description,
    robots: { index: false, follow: false },
    openGraph: {
      title,
      description,
      type: 'website',
    },
  };
}

export default async function PublicProposalPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const found = await findPublishedProposalBySlug(slug);

  if (!found) {
    notFound();
  }

  const { record } = found;
  const session = await getSession();
  const isOwnerPreview = Boolean(session?.userId && session.userId === record.userId);
  const unlocked = await hasValidPinAccess(slug, record.accessPinHash);

  if (!unlocked) {
    return (
      <PublicProposalViewer
        slug={slug}
        initialLocked={true}
        isOwnerPreview={isOwnerPreview}
        lockedMeta={{
          proposalTitle: record.proposalTitle,
          contractorName: record.generatedJSON?.contractorName || 'Agency',
          theme: record.theme,
        }}
      />
    );
  }

  return (
    <PublicProposalViewer
      slug={slug}
      initialLocked={false}
      isOwnerPreview={isOwnerPreview}
      initialProposal={stripPrivateProposalFields(record)}
    />
  );
}
