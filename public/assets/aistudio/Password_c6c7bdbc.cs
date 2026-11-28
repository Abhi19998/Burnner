using System;
using System.ComponentModel;
using System.Drawing;
using System.Windows.Forms;

namespace STM8Burn;

public class Password : Form
{
	private IContainer components = null;

	private TextBox textBox1;

	private Label label1;

	private Button button1;

	public Password()
	{
		InitializeComponent();
	}

	private void button1_Click(object sender, EventArgs e)
	{
		//IL_003e: Unknown result type (might be due to invalid IL or missing references)
		if (((Control)textBox1).Text == "9499")
		{
			CommonData.RemoteProtecEnable = true;
			((Form)this).Close();
		}
		else
		{
			((Control)textBox1).Text = null;
			MessageBox.Show("密码错误");
		}
	}

	private void TextBox1_KeyDown(object sender, KeyEventArgs e)
	{
		//IL_0002: Unknown result type (might be due to invalid IL or missing references)
		//IL_0009: Invalid comparison between Unknown and I4
		if ((int)e.KeyCode == 13)
		{
			button1_Click(sender, (EventArgs)(object)e);
		}
	}

	protected override void Dispose(bool disposing)
	{
		if (disposing && components != null)
		{
			components.Dispose();
		}
		((Form)this).Dispose(disposing);
	}

	private void InitializeComponent()
	{
		//IL_0002: Unknown result type (might be due to invalid IL or missing references)
		//IL_000c: Expected Obj, but got Unknown
		//IL_000d: Unknown result type (might be due to invalid IL or missing references)
		//IL_0017: Expected Obj, but got Unknown
		//IL_0018: Unknown result type (might be due to invalid IL or missing references)
		//IL_0022: Expected Obj, but got Unknown
		//IL_008b: Unknown result type (might be due to invalid IL or missing references)
		//IL_0095: Expected Obj, but got Unknown
		textBox1 = new TextBox();
		label1 = new Label();
		button1 = new Button();
		((Control)this).SuspendLayout();
		((Control)textBox1).Location = new Point(57, 35);
		((Control)textBox1).Name = "textBox1";
		((Control)textBox1).Size = new Size(100, 21);
		((Control)textBox1).TabIndex = 0;
		textBox1.UseSystemPasswordChar = true;
		((Control)textBox1).KeyDown += TextBox1_KeyDown;
		((Control)label1).AutoSize = true;
		((Control)label1).Location = new Point(57, 17);
		((Control)label1).Name = "label1";
		((Control)label1).Size = new Size(53, 12);
		((Control)label1).TabIndex = 1;
		((Control)label1).Text = "调试密码";
		((Control)button1).Location = new Point(70, 70);
		((Control)button1).Name = "button1";
		((Control)button1).Size = new Size(75, 23);
		((Control)button1).TabIndex = 2;
		((Control)button1).Text = "确认";
		((ButtonBase)button1).UseVisualStyleBackColor = false;
		((Control)button1).Click += button1_Click;
		((ContainerControl)this).AutoScaleDimensions = new SizeF(6f, 12f);
		((ContainerControl)this).AutoScaleMode = (AutoScaleMode)1;
		((Control)this).BackColor = SystemColors.GradientInactiveCaption;
		((Form)this).ClientSize = new Size(215, 107);
		((Control)this).Controls.Add((Control)(object)button1);
		((Control)this).Controls.Add((Control)(object)label1);
		((Control)this).Controls.Add((Control)(object)textBox1);
		((Form)this).FormBorderStyle = (FormBorderStyle)3;
		((Form)this).MaximizeBox = false;
		((Form)this).MinimizeBox = false;
		((Control)this).Name = "Password";
		((Form)this).StartPosition = (FormStartPosition)1;
		((Control)this).Text = "Password";
		((Form)this).TopMost = true;
		((Control)this).ResumeLayout(false);
		((Control)this).PerformLayout();
	}
}
