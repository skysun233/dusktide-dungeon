package com.whalenest.bosspractice;

import android.app.*;
import android.content.*;
import android.os.*;

public final class AdventureService extends Service {
    private PowerManager.WakeLock lock;
    public void onCreate(){
        super.onCreate();
        String channel="auto_adventure";
        NotificationManager nm=(NotificationManager)getSystemService(NOTIFICATION_SERVICE);
        Notification.Builder b;
        if(Build.VERSION.SDK_INT>=26){
            nm.createNotificationChannel(new NotificationChannel(channel,"后台自动冒险",NotificationManager.IMPORTANCE_LOW));
            b=new Notification.Builder(this,channel);
        }else b=new Notification.Builder(this);
        Intent game=new Intent(this,MainActivity.class).addFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP|Intent.FLAG_ACTIVITY_CLEAR_TOP);
        PendingIntent open=PendingIntent.getActivity(this,0,game,PendingIntent.FLAG_IMMUTABLE|PendingIntent.FLAG_UPDATE_CURRENT);
        startForeground(156,b.setSmallIcon(android.R.drawable.ic_media_play).setContentTitle("鲸巢地穴 · 自动冒险")
            .setContentText("点击返回游戏，可在暂停菜单接管").setOngoing(true).setContentIntent(open).build());
        lock=((PowerManager)getSystemService(POWER_SERVICE)).newWakeLock(PowerManager.PARTIAL_WAKE_LOCK,"whalenest:adventure");
        lock.acquire();
    }
    public int onStartCommand(Intent i,int flags,int id){return START_NOT_STICKY;}
    public IBinder onBind(Intent i){return null;}
    public void onDestroy(){if(lock!=null&&lock.isHeld())lock.release();stopForeground(true);super.onDestroy();}
}
