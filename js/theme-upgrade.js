/* Software updates are an independent category in the shared account details. */
(() => {
  'use strict';
  const copy = {
    ja:{title:'ソフトウェア更新',description:'kiryu11 NEXTのバージョンを確認し、新しい画面にアップデートできます。',action:'NEXTの更新画面を開く'},
    en:{title:'Software update',description:'Check the kiryu11 NEXT version and update your interface.',action:'Open the NEXT update screen'},
    zh:{title:'软件更新',description:'查看 kiryu11 NEXT 版本并更新界面。',action:'打开 NEXT 更新界面'},
    'zh-TW':{title:'軟體更新',description:'查看 kiryu11 NEXT 版本並更新介面。',action:'開啟 NEXT 更新畫面'},
    ko:{title:'소프트웨어 업데이트',description:'kiryu11 NEXT 버전을 확인하고 새 화면으로 업데이트하세요.',action:'NEXT 업데이트 화면 열기'},
    ru:{title:'Обновление ПО',description:'Проверьте версию kiryu11 NEXT и обновите интерфейс.',action:'Открыть экран обновления NEXT'}
  };
  function install() {
    const category = document.getElementById('accountSoftwareUpdate');
    const button = document.getElementById('themeUiSwitch');
    if (!category || !button) return;
    const updateLabels = () => {
      const labels = copy[document.documentElement.lang] || copy.en;
      category.querySelectorAll('[data-update-copy]').forEach(node => {
        node.textContent = labels[node.dataset.updateCopy];
      });
    };
    updateLabels();
    button.addEventListener('click', () => {
      const updater = new URL('software-update.html', location.href);
      updater.searchParams.set('return', location.pathname + location.search + location.hash);
      updater.hash = 'next';
      location.assign(updater.href);
    });
    new MutationObserver(updateLabels).observe(document.documentElement, {attributes:true,attributeFilter:['lang']});
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded',install,{once:true});
  else install();
})();
