'use client'

import { PlusIcon } from '@heroicons/react/24/outline'
import { getBlockComponent, BlockType } from './blocks'
import { useT } from '@/components/I18nProvider'

interface ProfileBlock {
  id: string
  type: BlockType
  data: any // JSON data parsed from string
  gridX: number
  gridY: number
  width: number
  height: number
  title?: string
  order: number
}

interface BlockGridProps {
  blocks?: ProfileBlock[]
  isOwner?: boolean
  authorId?: string
  onAddBlock?: () => void
  onDeleteBlock?: (blockId: string) => void
  onExpandBlock?: (blockId: string, direction: 'width' | 'height') => void
}

/**
 * BlockGrid - v0.1
 * Right section "ghost area" for customizable content blocks
 * Empty by default, encouraging intentional curation
 * Renders blocks in a 2-column grid system
 */
export default function BlockGrid({
  blocks = [],
  isOwner = false,
  authorId,
  onAddBlock,
  onDeleteBlock,
  onExpandBlock
}: BlockGridProps) {
  const { t } = useT()
  // Empty state for owners
  if (blocks.length === 0 && isOwner) {
    return (
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="text-lg font-semibold text-gray-100">{t('prof.blocks')}</h3>
          <button
            onClick={onAddBlock}
            className="p-2 bg-gray-800 text-gray-300 rounded-lg hover:bg-gray-700 transition-colors"
            title={t('prof.addBlock')}
          >
            <PlusIcon className="w-5 h-5" />
          </button>
        </div>

        <div className="min-h-[400px] flex items-center justify-center">
          <button
            onClick={onAddBlock}
            className="flex flex-col items-center gap-3 p-6 bg-gray-800/50 border-2 border-dashed border-gray-700 rounded-lg hover:border-blue-500 hover:bg-gray-800 transition-all group w-full"
          >
            <PlusIcon className="w-12 h-12 text-gray-600 group-hover:text-blue-500 transition-colors dark:text-gray-400" />
            <div className="text-center">
              <p className="text-sm font-medium text-gray-300 mb-1">
                {t('prof.addFirstBlock')}
              </p>
              <p className="text-xs text-gray-500 dark:text-gray-400">
                {t('prof.addFirstBlockHint')}
              </p>
            </div>
          </button>
        </div>

        {/* Ghost Area Hint */}
        <div className="p-4 bg-gray-800/30 border border-gray-700 rounded-lg">
          <p className="text-xs text-gray-500 mb-2 dark:text-gray-400">
            <span className="font-semibold text-gray-300">{t('prof.ghostArea')}</span> {t('prof.ghostAreaDesc')}
          </p>
          <ul className="text-xs text-gray-500 space-y-1 dark:text-gray-400">
            <li>• {t('prof.ghostBulletPortfolio')}</li>
            <li>• {t('prof.ghostBulletSocial')}</li>
            <li>• {t('prof.ghostBulletText')}</li>
            <li>• {t('prof.ghostBulletAuthors')}</li>
          </ul>
        </div>
      </div>
    )
  }

  // Empty state for visitors
  if (blocks.length === 0) {
    return (
      <div className="min-h-[400px] flex items-center justify-center">
        <div className="text-center text-gray-500 dark:text-gray-400">
          <p className="text-sm">{t('prof.noBlocksYet')}</p>
        </div>
      </div>
    )
  }

  // Block display
  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h3 className="text-lg font-semibold text-gray-100">{t('prof.blocks')}</h3>
        {isOwner && (
          <button
            onClick={onAddBlock}
            className="p-2 bg-gray-800 text-gray-300 rounded-lg hover:bg-gray-700 transition-colors"
            title={t('prof.addBlock')}
          >
            <PlusIcon className="w-5 h-5" />
          </button>
        )}
      </div>

      {/* Grid Layout - 2 columns, auto rows */}
      <div className="grid grid-cols-2 auto-rows-fr gap-4">
        {blocks.map((block) => {
          const BlockComponent = getBlockComponent(block.type as BlockType)
          
          if (!BlockComponent) {
            return (
              <div
                key={block.id}
                className="aspect-[3/4] bg-gray-800 border border-gray-700 rounded-lg flex items-center justify-center"
              >
                <p className="text-gray-500 text-sm dark:text-gray-400">{t('prof.unknownBlockType')}</p>
              </div>
            )
          }

          // Parse data if it's a string
          const blockData = typeof block.data === 'string' 
            ? JSON.parse(block.data) 
            : block.data

          return (
            <BlockComponent
              key={block.id}
              data={blockData}
              width={block.width}
              height={block.height}
              isOwner={isOwner}
              authorId={authorId}
              onDelete={onDeleteBlock ? () => onDeleteBlock(block.id) : undefined}
              onExpand={onExpandBlock ? (direction) => onExpandBlock(block.id, direction) : undefined}
            />
          )
        })}
      </div>
    </div>
  )
}
