package io.github.roseomer.gelirgider;

import android.os.Bundle;
import androidx.activity.EdgeToEdge;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        // Yerel eklenti: Gemini anahtarı (Android Keystore) ve isteği.
        registerPlugin(GizliAnahtarPlugin.class);
        // Yerel eklenti: fiş fotoğrafındaki yazıyı telefonda okur.
        registerPlugin(FisOkuPlugin.class);
        super.onCreate(savedInstanceState);
        EdgeToEdge.enable(this);
    }
}
