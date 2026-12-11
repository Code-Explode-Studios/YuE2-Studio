import type { Language } from './translations';

const en = { pause: 'Stop YuE2 engine', resume: 'Start YuE2 engine', paused: 'YuE2 engine stopped', failed: 'Could not change the YuE2 engine state.' };
export const enginePauseStrings: Record<Language, typeof en> = {
  en,
  ru: { pause: 'Остановить движок YuE2', resume: 'Запустить движок YuE2', paused: 'Движок YuE2 остановлен', failed: 'Не удалось изменить состояние движка YuE2.' },
  zh: { pause: '停止 YuE2 引擎', resume: '启动 YuE2 引擎', paused: 'YuE2 引擎已停止', failed: '无法更改 YuE2 引擎状态。' },
  ja: { pause: 'YuE2 エンジンを停止', resume: 'YuE2 エンジンを開始', paused: 'YuE2 エンジンは停止中', failed: 'YuE2 エンジンの状態を変更できませんでした。' },
  ko: { pause: 'YuE2 엔진 중지', resume: 'YuE2 엔진 시작', paused: 'YuE2 엔진 중지됨', failed: 'YuE2 엔진 상태를 변경할 수 없습니다.' },
  pt: { pause: 'Parar motor YuE2', resume: 'Iniciar motor YuE2', paused: 'Motor YuE2 parado', failed: 'Não foi possível alterar o estado do motor YuE2.' },
  hu: { pause: 'YuE2 motor leállítása', resume: 'YuE2 motor indítása', paused: 'A YuE2 motor leállt', failed: 'Nem sikerült módosítani a YuE2 motor állapotát.' },
  de: { pause: 'YuE2-Engine stoppen', resume: 'YuE2-Engine starten', paused: 'YuE2-Engine gestoppt', failed: 'Der Zustand der YuE2-Engine konnte nicht geändert werden.' },
};
