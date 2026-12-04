package local.phonecommander.observer;
import android.app.*;import android.os.*;import android.content.*;import android.media.projection.*;import android.provider.Settings;import android.widget.*;
public class ConsentActivity extends Activity {
 private TextView status;
 public void onCreate(Bundle saved){super.onCreate(saved);LinearLayout box=new LinearLayout(this);box.setOrientation(1);box.setPadding(24,24,24,24);setContentView(box);
  TextView title=new TextView(this);title.setText("Phone Commander · Chia sẻ màn hình");title.setTextSize(22);box.addView(title);
  TextView notice=new TextView(this);notice.setText("Chỉ chia sẻ qua USB với máy tính của bạn. Chế độ thử nghiệm này chỉ quan sát YouTube, không tự chạm và không đọc ô mật khẩu. Xem trước chỉ hoạt động khi đã bật quyền Trợ năng và YouTube đang mở. Phiên hết hạn sau 10 phút. Bấm Dừng để ngắt và thu hồi mã ghép nối.");box.addView(notice);
  Button access=new Button(this);access.setText("1. Mở cài đặt Trợ năng");access.setOnClickListener(v->startActivity(new Intent(Settings.ACTION_ACCESSIBILITY_SETTINGS)));box.addView(access);
  Button start=new Button(this);start.setText("2. Đồng ý và bắt đầu chia sẻ");start.setOnClickListener(v->{MediaProjectionManager m=(MediaProjectionManager)getSystemService(MEDIA_PROJECTION_SERVICE);startActivityForResult(m.createScreenCaptureIntent(),41);});box.addView(start);
  Button stop=new Button(this);stop.setText("Dừng chia sẻ và thu hồi ghép nối");stop.setOnClickListener(v->{stopService(new Intent(this,CaptureService.class));Hub.stop();status.setText("Đã dừng chia sẻ và thu hồi ghép nối.");});box.addView(stop);status=new TextView(this);status.setText("Chưa chia sẻ màn hình.");status.setTextIsSelectable(true);box.addView(status);
 }
 protected void onActivityResult(int request,int result,Intent data){super.onActivityResult(request,result,data);if(request==41&&result==RESULT_OK&&data!=null){Hub.start();Intent intent=new Intent(this,CaptureService.class).putExtra("result",result).putExtra("projection",data);startForegroundService(intent);status.setText("Chỉ nhập mã trên dashboard của bạn: "+Hub.token+"\nHết hạn sau 10 phút. Không lưu ảnh hoặc sự kiện vào bộ nhớ máy.");}}
}
