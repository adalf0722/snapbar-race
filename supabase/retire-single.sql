-- 雙模式網站上線後停用舊版寫入。保留場次、金鑰和新版成績。
revoke execute on function public.snapbar_board(text,text,jsonb),
  public.snapbar_board_v2(text,text,jsonb,text),public.snapbar_admin(text,text,text,text),
  snapbar.sync_board(text,text,jsonb,text),snapbar.manage(text,text,text,text)
  from anon,authenticated,public;
