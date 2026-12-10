package io.github.roseomer.gelirgider;

import android.os.Bundle;
import androidx.activity.EdgeToEdge;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        // Yerel eklenti: Gemini anahtarı (Android Keystore) ve isteği.
        registerPlugin(GizliAnahtarPlugin.class);
        super.onCreate(savedInstanceState);
        EdgeToEdge.enable(this);
    }
}
