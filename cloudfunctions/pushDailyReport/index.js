const cloud = require('wx-server-sdk');
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV });
const db = cloud.database();

const SERVICE_APPID = process.env.SERVICE_ACCOUNT_APPID || '';
const SERVICE_TEMPLATE_ID = process.env.SERVICE_TEMPLATE_ID || '';
const MINI_SUBSCRIBE_TEMPLATE_ID = process.env.MINI_SUBSCRIBE_TEMPLATE_ID || '';

exports.main = async (event) => {
  const { OPENID } = cloud.getWXContext();
  const { day, dateStr, learnedSummary } = event;
  const profileRes = await db.collection('camp_profiles').where({ child_openid: OPENID }).get();
  if (!profileRes.data.length) return { ok: false, reason: 'PROFILE_NOT_FOUND' };

  const profile = profileRes.data[0];
  const bindings = profile.parent_bindings || [];
  const results = [];

  for (const parent of bindings) {
    if (parent.service_account_followed && SERVICE_APPID && SERVICE_TEMPLATE_ID) {
      try {
        await cloud.openapi.uniformMessage.send({
          touser: parent.parent_openid,
          mpTemplateMsg: {
            appid: SERVICE_APPID,
            templateId: SERVICE_TEMPLATE_ID,
            miniprogram: {
              appid: process.env.MINIPROGRAM_APPID,
              pagepath: `pages/journal/index?date=${dateStr}`
            },
            data: {
              first: { value: `宝贝已完成第 ${day} 天《魔法绘本营地》探索，进入休息时间啦` },
              keyword1: { value: dateStr },
              keyword2: { value: learnedSummary || '完成今日自然画卷探索' },
              remark: { value: '点击查看宝贝亲笔描红的《每日营地手账》' }
            }
          }
        });
        results.push({ role: parent.role, channel: 'service_account', status: 'sent' });
        continue;
      } catch (e) {}
    }

    if ((parent.subscribe_msg_quota || 0) > 0 && MINI_SUBSCRIBE_TEMPLATE_ID) {
      try {
        await cloud.openapi.subscribeMessage.send({
          touser: parent.parent_openid,
          templateId: MINI_SUBSCRIBE_TEMPLATE_ID,
          page: `pages/journal/index?date=${dateStr}`,
          data: {
            thing1: { value: `营地第${day}天手账已生成` },
            thing2: { value: (learnedSummary || '今日探索已完成').slice(0, 20) },
            date3: { value: dateStr }
          }
        });
        parent.subscribe_msg_quota = Math.max(0, parent.subscribe_msg_quota - 1);
        results.push({ role: parent.role, channel: 'mini_subscribe', status: 'sent' });
      } catch (e) {
        results.push({ role: parent.role, channel: 'mini_subscribe', status: 'failed' });
      }
    }
  }

  await db.collection('camp_profiles').doc(profile._id).update({ data: { parent_bindings: bindings } });
  return { ok: true, results };
};
