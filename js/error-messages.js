// Short messages shared by the index error dialogs and the error directory.
// Full explanations remain in the errors database and are fetched by error_search.
(() => {
 'use strict';
 const messages={
  "1011": {
    "ja": "既に所有しているようです。",
    "en": "You already own this content.",
    "zh": "您已拥有此项目。",
    "zh-TW": "你已經擁有了。",
    "ko": "이미 가지고 있습니다.",
    "ru": "Оно у вас уже есть."
  },
  "1012": {
    "ja": "このアクティベーションコードは無効です。",
    "en": "This Activation Code is invalid.",
    "zh": "该激活代码无效。",
    "zh-TW": "該啟用代碼無效。",
    "ko": "유효하지 않은 코드입니다.",
    "ru": "Код активации недействителен."
  },
  "1013": {
    "ja": "このアクティベーションコードは使用済みです。",
    "en": "This Activation Code has already been used.",
    "zh": "此激活代码已被激活。",
    "zh-TW": "此啟用代碼已啟用。",
    "ko": "이 코드는 이미 사용되었습니다.",
    "ru": "Этот код уже активирован."
  },
  "1014": {
    "ja": "この追加コンテンツを利用するには、次のコンテンツの所有が必要です。",
    "en": "You must own the following content to use this Add-on.",
    "zh": "要使用此附加内容，必须拥有以下内容。",
    "zh-TW": "若要使用此附加內容，必須擁有以下內容。",
    "ko": "이 추가 콘텐츠를 이용하려면 다음 콘텐츠를 소유해야 합니다.",
    "ru": "Для использования этого дополнения необходимо владеть следующим контентом."
  },
  "2011": {
    "ja": "ポイントが不足しています。",
    "en": "You do not have enough points.",
    "zh": "您的积分不足。",
    "zh-TW": "您的積分不足",
    "ko": "포인트가 부족합니다.",
    "ru": "У вас недостаточно очков."
  },
  "3001": {
    "ja": "このコンテンツは解禁していません。",
    "en": "This content has not been released.",
    "zh": "此内容尚未发布。",
    "zh-TW": "此內容尚未發佈。",
    "ko": "이 콘텐츠는 아직 출시되지 않았습니다.",
    "ru": "Этот контент еще не выпущен."
  },
  "3002": {
    "ja": "このコンテンツは配信終了しました。",
    "en": "This content is no longer available.",
    "zh": "此内容已停止提供。",
    "zh-TW": "此內容已結束配信。",
    "ko": "이 콘텐츠는 배포가 종료되었습니다.",
    "ru": "Срок действия этого контента истек."
  },
  "5000": {
    "ja": "通信エラーが発生しました。時間をおいて再度お試しください。",
    "en": "A communication error occurred. Please try again later.",
    "zh": "发生通信错误。请稍后重试。",
    "zh-TW": "發生通訊錯誤。請稍後重試。",
    "ko": "통신 오류가 발생했습니다. 잠시 후 다시 시도해 주세요.",
    "ru": "Ошибка связи. Повторите попытку позже."
  }
};
 const fallback={"ja":"詳細を確認する","en":"View error details","zh":"查看错误详情","zh-TW":"查看錯誤詳細資訊","ko":"오류 상세 보기","ru":"Посмотреть описание ошибки"};
 globalThis.KiryuErrorMessages=Object.freeze({
  get(code,lang='ja'){const row=messages[String(code)];return row?(row[lang]||row.ja):'';},
  fallback(lang='ja'){return fallback[lang]||fallback.ja;}
 });
})();
