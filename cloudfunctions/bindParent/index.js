const cloud = require('wx-server-sdk');
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV });
const db = cloud.database();

exports.main = async (event) => {
  const { OPENID, UNIONID } = cloud.getWXContext();
  const { action, token, role, serviceAccountFollowed } = event;

  if (action === 'create_token') {
    const bindToken = `${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
    const expireAt = Date.now() + 10 * 60 * 1000;
    await db.collection('bind_tokens').add({
      data: {
        token: bindToken,
        child_openid: OPENID,
        child_unionid: UNIONID || '',
        expire_at: expireAt,
        used: false
      }
    });
    return { ok: true, bind_token: bindToken, expire_at: expireAt };
  }

  if (action === 'confirm_bind') {
    const tokenRes = await db.collection('bind_tokens').where({ token, used: false }).get();
    if (!tokenRes.data.length) return { ok: false, reason: 'INVALID_OR_USED_TOKEN' };
    const record = tokenRes.data[0];
    if (Date.now() > record.expire_at) return { ok: false, reason: 'TOKEN_EXPIRED' };

    const profileRes = await db.collection('camp_profiles').where({ child_openid: record.child_openid }).get();
    const existingBindings = (profileRes.data[0] && profileRes.data[0].parent_bindings) || [];
    if (existingBindings.length >= 2) return { ok: false, reason: 'MAX_PARENTS_REACHED' };

    const newBinding = {
      parent_openid: OPENID,
      parent_unionid: UNIONID || '',
      role: role || '家长',
      service_account_followed: Boolean(serviceAccountFollowed),
      subscribe_msg_quota: 1,
      bound_at: Date.now()
    };
    const updatedBindings = existingBindings.filter(b => b.parent_openid !== OPENID).concat(newBinding);

    if (profileRes.data.length) {
      await db.collection('camp_profiles').doc(profileRes.data[0]._id).update({
        data: { parent_bindings: updatedBindings }
      });
    } else {
      await db.collection('camp_profiles').add({
        data: { child_openid: record.child_openid, parent_bindings: updatedBindings }
      });
    }
    await db.collection('bind_tokens').doc(record._id).update({ data: { used: true } });
    return { ok: true, bindings_count: updatedBindings.length };
  }

  return { ok: false, reason: 'UNKNOWN_ACTION' };
};
