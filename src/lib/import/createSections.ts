/**
 * Creates draft Section rows for imported chapters (shared by the paste/upload
 * importer and the URL importer). Continues chapter numbering after existing
 * sections; stores canonical block JSON ({ type: 'prose', text }) + content hash.
 */
import { prisma } from '@/lib/database/PrismaService'
import { computeContentHash } from '@/lib/content-hash'
import type { ImportChapter } from '@/lib/import/manuscript'
import { countWords } from '@/lib/import/manuscript'

export async function createDraftSections(workId: string, chapters: ImportChapter[]) {
  const lastSection = await prisma.section.findFirst({
    where: { workId },
    orderBy: { chapterNumber: 'desc' },
    select: { chapterNumber: true },
  })
  let currentChapterNum = (lastSection?.chapterNumber || 0) + 1

  const sectionsToCreate = chapters.map((chapter) => {
    const content = JSON.stringify([{ type: 'prose', text: chapter.content }])
    return {
      title: (chapter.title || `Chapter ${currentChapterNum}`).slice(0, 200),
      content,
      contentHash: computeContentHash(content),
      wordCount: countWords(chapter.content),
      chapterNumber: currentChapterNum++,
      workId,
      status: 'draft',
    }
  })

  return Promise.all(sectionsToCreate.map((data) => prisma.section.create({ data })))
}
