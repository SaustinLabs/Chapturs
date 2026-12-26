'use client'

import React, { useState, useEffect } from 'react';
import { useT } from '@/components/I18nProvider';

const AdSupportSettings: React.FC = () => {
  const { t } = useT();
  const [adSupportLevel, setAdSupportLevel] = useState<'normal' | 'boosted' | 'video'>('normal');
  const [supportCreator, setSupportCreator] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch('/api/user/monetization')
      .then(res => res.json())
      .then(data => {
        setAdSupportLevel(data.adSupportLevel || 'normal');
        setSupportCreator(data.adSupportLevel === 'boosted' || data.adSupportLevel === 'video');
        setLoading(false);
      });
  }, []);

  const save = async (level: 'normal' | 'boosted' | 'video') => {
    setLoading(true);
    await fetch('/api/user/monetization', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ adSupportLevel: level }),
    });
    setLoading(false);
  };

  return (
    <div className="space-y-4">
      {loading && <div>{t('tool.adSupport.loading')}</div>}
      <h2 className="text-xl font-bold">{t('tool.adSupport.title')}</h2>
      <div>
        <label className="flex items-center space-x-2">
          <input
            type="checkbox"
            checked={supportCreator}
            onChange={e => setSupportCreator(e.target.checked)}
            className="w-4 h-4"
          />
          <span>{t('tool.adSupport.supportCreator')}</span>
        </label>
      </div>
      {supportCreator && (
        <div className="space-y-2">
          <label className="block font-medium">{t('tool.adSupport.level')}</label>
          <select
            value={adSupportLevel}
            onChange={e => setAdSupportLevel(e.target.value as any)}
            className="border rounded px-2 py-1"
          >
            <option value="normal">{t('tool.adSupport.levelNormal')}</option>
            <option value="boosted">{t('tool.adSupport.levelBoosted')}</option>
            <option value="video">{t('tool.adSupport.levelVideo')}</option>
          </select>
          <p className="text-xs text-gray-500 dark:text-gray-400">{t('tool.adSupport.hint')}</p>
        </div>
      )}
    </div>
  );
};

export default AdSupportSettings;
